<!--
  Spoiler: inline text hidden under a field of drifting specks, like a spoiler in a chat app.
  Ported from Kokonut UI's spoiler-text (https://kokonutui.com/docs/texts/spoiler-text, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Box, Speck } from './spoiler-text'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { easeOut, farthestCorner, fitCanvas, makeSpecks, paint, WAVE_MS } from './spoiler-text'

export interface SpoilerProps {
  /** Controlled state. Leave it out and the spoiler keeps its own. */
  revealed?: boolean
  defaultRevealed?: boolean
  /** What screen readers hear while the text is hidden. */
  label?: string
  /** Classes for the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<SpoilerProps>(), {
  revealed: undefined,
  defaultRevealed: false,
  label: 'Hidden text. Activate to reveal.',
  class: undefined,
})

const emit = defineEmits<{
  /** Fired when the spoiler is revealed. */
  (e: 'revealedChange', revealed: boolean): void
  /** Same as `revealedChange`, so `v-model:revealed` works. */
  (e: 'update:revealed', revealed: boolean): void
}>()

defineSlots<{
  /** The text to hide. */
  default?: () => unknown
}>()

const ownRevealed = ref(props.defaultRevealed)
const revealed = computed(() => props.revealed ?? ownRevealed.value)
// The specks stay on screen while the wave clears them, after `revealed`.
const clearing = ref(false)
const showSpecks = computed(() => !revealed.value || clearing.value)

const rootRef = useTemplateRef<HTMLSpanElement>('root')
const textRef = useTemplateRef<HTMLSpanElement>('text')
const canvasRef = useTemplateRef<HTMLCanvasElement>('canvas')
let wave: { x: number, y: number, start: number } | null = null

function reveal(clientX?: number, clientY?: number): void {
  if (revealed.value) {
    return
  }
  const canvas = canvasRef.value
  const rect = canvas?.getBoundingClientRect()
  const first = textRef.value?.getClientRects()[0]
  if (rect) {
    // A keyboard reveal starts from the start of the first line.
    const x = clientX ?? (first ? first.left + 4 : rect.left)
    const y = clientY ?? (first ? first.top + first.height / 2 : rect.top)
    wave = {
      x: x - rect.left,
      y: y - rect.top,
      start: performance.now(),
    }
    clearing.value = true
  }
  ownRevealed.value = true
  emit('revealedChange', true)
  emit('update:revealed', true)
}

// Hiding again (a controlled parent can) forgets any wave in progress.
watch(revealed, (value) => {
  if (!value) {
    wave = null
    clearing.value = false
  }
})

function setup(): (() => void) | undefined {
  const root = rootRef.value
  const text = textRef.value
  const canvas = canvasRef.value
  const ctx = canvas?.getContext('2d')
  if (!(root && text && canvas && ctx)) {
    return
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let boxes: Box[] = []
  let specks: Speck[] = []
  let width = 0
  let height = 0
  let color = 'currentColor'
  let frame = 0
  let last = 0
  let visible = true

  const layout = (): void => {
    const fitted = fitCanvas(canvas, ctx, text)
    if (!fitted) {
      return
    }
    ({ width, height, boxes } = fitted)
    specks = makeSpecks(boxes)
    color = getComputedStyle(root).color
  }

  const draw = (now: number): void => {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
    last = now
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = color

    const current = wave
    const radius = current
      ? farthestCorner(current, width, height)
      * easeOut(Math.min(1, (now - current.start) / WAVE_MS))
      : -1
    const alive = paint(ctx, specks, {
      now,
      dt,
      wave: current,
      radius,
      boxes,
      reduced,
    })

    if (current && alive === 0) {
      wave = null
      clearing.value = false
      return
    }
    if ((!reduced || current) && visible) {
      frame = requestAnimationFrame(draw)
    }
  }

  const restart = (): void => {
    cancelAnimationFrame(frame)
    last = 0
    frame = requestAnimationFrame(draw)
  }

  layout()
  restart()

  // Text rewraps when its container changes width; lay the specks out again.
  const resize = new ResizeObserver(() => {
    if (!wave) {
      layout()
      restart()
    }
  })
  const block = root.parentElement ?? root
  resize.observe(block)

  // Off screen, the shimmer stops.
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true
    if (visible) {
      restart()
    }
    else {
      cancelAnimationFrame(frame)
    }
  })
  seen.observe(root)

  return () => {
    cancelAnimationFrame(frame)
    resize.disconnect()
    seen.disconnect()
  }
}

let teardown: (() => void) | undefined
onMounted(() => {
  if (showSpecks.value) {
    teardown = setup()
  }
})
watch(showSpecks, (value) => {
  teardown?.()
  teardown = value ? setup() : undefined
}, { flush: 'post' })
onBeforeUnmount(() => {
  teardown?.()
  teardown = undefined
})

function onClick(event: MouseEvent): void {
  // A keyboard "click" has no position; start from the first line instead.
  if (event.detail === 0) {
    reveal()
  }
  else {
    reveal(event.clientX, event.clientY)
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (revealed.value) {
    return
  }
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    reveal()
  }
}
</script>

<template>
  <!-- A <button> can't wrap across lines like inline text, so the root is a span with role="button" while hidden. -->
  <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions, vue-a11y/no-noninteractive-tabindex -->
  <span
    ref="root"
    :aria-label="revealed ? undefined : props.label"
    :class="cn(
      'relative rounded-[3px] [-webkit-box-decoration-break:clone] [box-decoration-break:clone]',
      revealed
        ? 'outline-none'
        : 'cursor-pointer bg-zinc-900/[0.06] outline-none transition-colors duration-150 hover:bg-zinc-900/10 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:bg-white/[0.08] dark:hover:bg-white/12 dark:focus-visible:ring-zinc-400',
      props.class,
    )"
    :role="revealed ? undefined : 'button'"
    :tabindex="revealed ? -1 : 0"
    @click="!revealed && onClick($event)"
    @keydown="onKeydown"
  >
    <span
      ref="text"
      :aria-hidden="revealed ? undefined : true"
      :class="cn(
        'transition-[opacity,filter] duration-[450ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity',
        revealed ? 'opacity-100 blur-0' : 'select-none opacity-0 blur-[6px]',
      )"
    ><slot /></span>
    <canvas v-if="showSpecks" ref="canvas" class="pointer-events-none absolute" />
  </span>
</template>
