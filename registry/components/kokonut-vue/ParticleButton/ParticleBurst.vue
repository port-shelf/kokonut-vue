<!--
  Particle burst: small chips of the button's own colour fly off its top edge on one canvas.
  Ported from Kokonut UI's particle-button (https://kokonutui.com/docs/buttons/particle-button, MIT).
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { BLEED, createParticles, DRAG, GRAVITY, LIFETIME } from './particles'

const props = defineProps<{
  /** Horizontal start of the burst, in px from the button's left edge. */
  originX: number
  /** CSS colour of the chips. */
  color: string
}>()

const emit = defineEmits<{
  /** Fires once the burst is over and the canvas can be removed. */
  done: []
}>()

const canvasRef = useTemplateRef<HTMLCanvasElement>('canvas')
let teardown: (() => void) | undefined

function setup(): (() => void) | undefined {
  const canvas = canvasRef.value
  const ctx = canvas?.getContext('2d')
  const parent = canvas?.parentElement?.parentElement
  if (!(canvas && ctx && parent))
    return
  const { originX, color } = props
  const dpr = window.devicePixelRatio || 1
  const width = parent.offsetWidth
  const cssW = width + BLEED * 2
  const cssH = parent.offsetHeight + BLEED * 2
  canvas.width = cssW * dpr
  canvas.height = cssH * dpr
  ctx.scale(dpr, dpr)

  const particles = createParticles(originX, width)
  const start = performance.now()
  let last = start
  let frame = 0

  const tick = (now: number): void => {
    const dt = Math.min(now - last, 32)
    last = now
    const t = (now - start) / LIFETIME
    ctx.clearRect(0, 0, cssW, cssH)
    if (t >= 1) {
      emit('done')
      return
    }
    ctx.fillStyle = color
    ctx.globalAlpha = 1 - t * t
    for (const p of particles) {
      p.vx *= 1 - DRAG * dt
      p.vy = p.vy * (1 - DRAG * dt) + GRAVITY * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.angle += p.spin * dt
      ctx.save()
      ctx.translate(p.x + BLEED, p.y + BLEED)
      ctx.rotate(p.angle)
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
      ctx.restore()
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}

function restart(): void {
  teardown?.()
  teardown = setup()
}

onMounted(restart)
watch(() => [props.originX, props.color], restart)
onBeforeUnmount(() => teardown?.())
</script>

<template>
  <span
    aria-hidden="true"
    class="pointer-events-none absolute"
    :style="{
      top: `${-BLEED}px`,
      left: `${-BLEED}px`,
      width: `calc(100% + ${BLEED * 2}px)`,
      height: `calc(100% + ${BLEED * 2}px)`,
    }"
  >
    <canvas ref="canvas" class="block h-full w-full" />
  </span>
</template>
