<!--
  Halftone Background: any image, or a lit sphere, printed as a halftone dot screen, with a loupe that prints finer under the cursor.
  Ported from Kokonut UI's halftone-background (https://kokonutui.com/docs/backgrounds/halftone-background, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Field } from './halftone'
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { imageField, INTRO_MS, LOUPE, LOUPE_DETAIL, LOUPE_LAG, screen, sphereField } from './halftone'

export interface HalftoneBackgroundProps {
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
  /**
   * An image to print as dots. It must be same-origin or served with CORS
   * headers. Without one, a lit sphere is drawn.
   */
  src?: string
  /** Distance between dots, in px. */
  cell?: number
  /** Screen angle in degrees; 45 is the classic print angle. */
  angle?: number
  /** Show a loupe under the cursor that prints at twice the resolution. */
  loupe?: boolean
}

const props = withDefaults(defineProps<HalftoneBackgroundProps>(), {
  cell: 9,
  angle: 45,
  loupe: true,
})

defineSlots<{
  /** Content shown over the dots. Provide an empty slot for a bare background. */
  default?: () => unknown
}>()

const rootRef = useTemplateRef<HTMLDivElement>('root')
const canvasRef = useTemplateRef<HTMLCanvasElement>('canvas')
const inkRef = useTemplateRef<HTMLSpanElement>('ink')

let teardown: (() => void) | undefined

function setup(): (() => void) | undefined {
  const root = rootRef.value
  const canvas = canvasRef.value
  const ctx = canvas?.getContext('2d')
  if (!(root && canvas && ctx && inkRef.value)) {
    return
  }
  const inkEl = inkRef.value
  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches
  const { src, cell, angle, loupe } = props
  const pitch = Math.max(cell, 4)
  const theta = (angle * Math.PI) / 180

  // The full print, drawn once per size or theme, then copied each frame.
  const base = document.createElement('canvas')
  const baseCtx = base.getContext('2d')
  const probe = document
    .createElement('canvas')
    .getContext('2d', { willReadFrequently: true })
  if (!(baseCtx && probe)) {
    return
  }

  let width = 0
  let height = 0
  let dpr = 1
  let field: Field | null = null
  let image: HTMLImageElement | null = null
  let ink = ''
  let invert = false
  let raf = 0
  let last = 0
  let visible = true
  let introStart = reduceMotion ? -1 : 0
  const lens = { x: 0, y: 0, tx: 0, ty: 0, r: 0, target: 0, placed: false }

  const readTheme = () => {
    const color = getComputedStyle(inkEl).color
    // Light ink means a dark page: print the light, not the shadow, so
    // the picture still reads the right way round. Read through a 1px
    // canvas, which understands any CSS color, oklch included.
    probe.clearRect(0, 0, 1, 1)
    probe.fillStyle = color
    probe.fillRect(0, 0, 1, 1)
    const [r, g, b] = probe.getImageData(0, 0, 1, 1).data
    const light = (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255 > 0.5
    const key = `${color}|${light}`
    if (key === ink) {
      return false
    }
    ink = key
    invert = light
    return true
  }

  const introGrow = (now: number) => {
    if (introStart === 0) {
      // Waiting to scroll into view: nothing printed yet.
      return () => 0
    }
    if (introStart < 0) {
      return undefined
    }
    const t = (now - introStart) / INTRO_MS
    // A diagonal sweep, each dot easing out as the front passes it.
    return (x: number, y: number) => {
      const front = t * 1.5 - (x + y) / (width + height)
      const k = Math.min(Math.max(front * 3, 0), 1)
      return 1 - (1 - k) ** 3
    }
  }

  const renderBase = (now = performance.now()) => {
    if (!field) {
      return
    }
    baseCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
    baseCtx.clearRect(0, 0, width, height)
    baseCtx.fillStyle = getComputedStyle(inkEl).color
    baseCtx.beginPath()
    screen(baseCtx, field, {
      width,
      height,
      cell: pitch,
      angle: theta,
      grow: introGrow(now),
    })
    baseCtx.fill()
  }

  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(base, 0, 0)
    if (!field || lens.r < 1) {
      return
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    // Under the loupe: clear the coarse print, then print finer.
    ctx.save()
    ctx.beginPath()
    ctx.arc(lens.x, lens.y, lens.r, 0, Math.PI * 2)
    ctx.clip()
    ctx.clearRect(lens.x - lens.r, lens.y - lens.r, lens.r * 2, lens.r * 2)
    ctx.fillStyle = getComputedStyle(inkEl).color
    ctx.beginPath()
    const size = lens.r * 2 + pitch
    const fine = pitch / LOUPE_DETAIL
    ctx.translate(lens.x - size / 2, lens.y - size / 2)
    const local: Field = (x, y) =>
      (field as Field)(x + lens.x - size / 2, y + lens.y - size / 2)
    screen(ctx, local, {
      width: size,
      height: size,
      cell: fine,
      angle: theta,
    })
    ctx.fill()
    ctx.restore()
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.beginPath()
    ctx.arc(lens.x, lens.y, lens.r - 0.5, 0, Math.PI * 2)
    ctx.strokeStyle = getComputedStyle(inkEl).color
    ctx.globalAlpha = 0.25
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  const build = () => {
    const rect = canvas.getBoundingClientRect()
    if (rect.width < 2 || rect.height < 2) {
      return
    }
    width = rect.width
    height = rect.height
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    base.width = canvas.width
    base.height = canvas.height
    field
      = (image?.complete && image.naturalWidth > 0
        ? imageField(image, width, height, invert)
        : null) ?? sphereField(width, height, invert)
    renderBase()
    draw()
  }

  const frame = (now: number) => {
    raf = 0
    if (!visible) {
      return
    }
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60
    last = now
    let busy = false
    if (introStart > 0) {
      renderBase(now)
      if (now - introStart > INTRO_MS * 1.6) {
        introStart = -1
        renderBase(now)
      }
      else {
        busy = true
      }
    }
    const k = 1 - Math.exp(-dt / LOUPE_LAG)
    lens.x += (lens.tx - lens.x) * k
    lens.y += (lens.ty - lens.y) * k
    // The loupe opens and closes quickly, and never from nothing.
    lens.r += (lens.target - lens.r) * (1 - Math.exp(-dt / 0.06))
    if (lens.target === 0 && lens.r < LOUPE * 0.4) {
      lens.r = 0
    }
    busy ||= Math.abs(lens.tx - lens.x) + Math.abs(lens.ty - lens.y) > 0.3
      || Math.abs(lens.target - lens.r) > 0.3
    draw()
    if (busy) {
      raf = requestAnimationFrame(frame)
    }
  }

  const start = () => {
    if (!raf && visible) {
      last = 0
      raf = requestAnimationFrame(frame)
    }
  }

  readTheme()
  canvas.style.opacity = '1'

  if (src) {
    image = new Image()
    image.crossOrigin = 'anonymous'
    image.decoding = 'async'
    image.onload = () => {
      build()
      start()
    }
    image.src = src
  }
  build()

  let size = ''
  const resizeObserver = new ResizeObserver(() => {
    const next = `${canvas.clientWidth}x${canvas.clientHeight}`
    if (next !== size) {
      size = next
      build()
    }
  })
  resizeObserver.observe(canvas)

  // A tab coming back must not wake a background that's scrolled away.
  let onScreen = true
  const intersection = new IntersectionObserver(
    ([entry]) => {
      onScreen = entry!.isIntersecting
      visible = onScreen && document.visibilityState === 'visible'
      if (visible && introStart === 0 && entry!.intersectionRatio > 0.3) {
        introStart = performance.now()
      }
      start()
    },
    { threshold: [0, 0.3] },
  )
  intersection.observe(root)
  const onVisibility = () => {
    visible = onScreen && document.visibilityState === 'visible'
    start()
  }
  document.addEventListener('visibilitychange', onVisibility)

  // Follow light and dark mode without asking the app for a theme. Only
  // checked while the background is on screen.
  const themeTimer = window.setInterval(() => {
    if (!visible) {
      return
    }
    if (readTheme()) {
      build()
    }
  }, 500)

  const place = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    lens.tx = event.clientX - rect.left
    lens.ty = event.clientY - rect.top
    if (!lens.placed || reduceMotion) {
      lens.x = lens.tx
      lens.y = lens.ty
      lens.placed = true
    }
    lens.target = LOUPE
    if (reduceMotion) {
      lens.r = LOUPE
    }
    start()
  }
  const onMove = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' || event.buttons) {
      place(event)
    }
  }
  const onHide = () => {
    lens.target = 0
    lens.placed = false
    if (reduceMotion) {
      lens.r = 0
    }
    start()
  }
  const onUp = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') {
      onHide()
    }
  }
  if (loupe) {
    root.addEventListener('pointermove', onMove)
    root.addEventListener('pointerdown', place)
    root.addEventListener('pointerup', onUp)
    root.addEventListener('pointercancel', onHide)
    root.addEventListener('pointerleave', onHide)
  }

  return () => {
    cancelAnimationFrame(raf)
    resizeObserver.disconnect()
    intersection.disconnect()
    document.removeEventListener('visibilitychange', onVisibility)
    window.clearInterval(themeTimer)
    if (image) {
      image.onload = null
    }
    root.removeEventListener('pointermove', onMove)
    root.removeEventListener('pointerdown', place)
    root.removeEventListener('pointerup', onUp)
    root.removeEventListener('pointercancel', onHide)
    root.removeEventListener('pointerleave', onHide)
  }
}

onMounted(() => {
  teardown = setup()
})

// Upstream's effect re-runs when any of these change.
watch(() => [props.src, props.cell, props.angle, props.loupe], () => {
  teardown?.()
  teardown = setup()
})

onBeforeUnmount(() => {
  teardown?.()
  teardown = undefined
})
</script>

<template>
  <div
    ref="root"
    :class="cn(
      '@container relative flex min-h-[560px] w-full touch-pan-y items-center overflow-hidden bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100',
      props.class,
    )"
  >
    <!-- Ink color for the canvas, so the dots follow the theme. -->
    <span ref="ink" class="hidden text-zinc-900 dark:text-zinc-300" />
    <div aria-hidden="true" class="pointer-events-none absolute inset-0">
      <canvas
        ref="canvas"
        class="h-full w-full opacity-0 transition-opacity duration-300 ease-out"
      />
    </div>
    <slot v-if="$slots.default" />
    <div
      v-else
      class="pointer-events-none relative @3xl:mx-0 mx-auto flex max-w-md flex-col @3xl:items-start items-center gap-4 self-end @3xl:self-center px-6 @3xl:pb-0 pb-16 @3xl:pl-16 @3xl:text-left text-center"
    >
      <h2 class="font-semibold @3xl:text-5xl text-4xl tracking-tight">
        Printed in dots
      </h2>
      <p class="max-w-sm text-base text-zinc-600 dark:text-zinc-400">
        Any picture as a halftone screen. Hover or drag across it to look closer
        through the loupe.
      </p>
    </div>
  </div>
</template>
