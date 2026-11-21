<!--
  Signature Pad: a signature field with a sprung pen tip, speed-weighted ink and SVG output.
  Ported from Kokonut UI's signature-pad (https://kokonutui.com/docs/inputs/signature-pad, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Stroke } from './ink'
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import {
  clamp,
  CLEAR_MS,
  INK,
  MAX_WIDTH,
  MIN_GAP,
  MIN_WIDTH,
  paint,
  SPEED_FOR_MIN,
  STEP,
  TIP_DAMPING,
  TIP_STIFFNESS,
  toSvg,
  WIDTH_EASE,
} from './ink'

export interface SignaturePadProps {
  /** Accessible name of the drawing area. */
  label?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

withDefaults(defineProps<SignaturePadProps>(), {
  label: 'Signature',
})

const emit = defineEmits<{
  /** Called after each stroke, undo or clear, with the signature as SVG, or null once it's empty. */
  change: [svg: string | null]
}>()

const wrapRef = useTemplateRef<HTMLDivElement>('wrap')
const canvasRef = useTemplateRef<HTMLCanvasElement>('canvas')
const count = ref(0)
const drawing = ref(false)
const clearing = ref(false)

const sim = {
  strokes: [] as Stroke[],
  // Points of the current stroke already on the canvas.
  painted: 0,
  held: false,
  pressure: 0.5,
  usesPressure: false,
  targetX: 0,
  targetY: 0,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  width: MAX_WIDTH,
  raf: 0,
  last: 0,
  carry: 0,
  reduceMotion: false,
  clearing: false,
  size: { width: 0, height: 0 },
}

let teardown: (() => void) | undefined

function context(): CanvasRenderingContext2D | null {
  const ctx = canvasRef.value?.getContext('2d')
  if (ctx) {
    ctx.fillStyle = INK
  }
  return ctx ?? null
}

/** Repaints every stroke, or only the first `fraction` of all the ink. */
function redraw(fraction = 1): void {
  const ctx = context()
  const s = sim
  if (!ctx) {
    return
  }
  ctx.clearRect(0, 0, s.size.width, s.size.height)
  const total = s.strokes.reduce((sum, st) => sum + st.length, 0)
  let budget = Math.round(total * fraction)
  for (let k = 0; k < s.strokes.length && budget > 0; k++) {
    const stroke = s.strokes[k]!
    const open = s.held && k === s.strokes.length - 1
    paint(ctx, stroke, 0, Math.min(stroke.length, budget), open)
    budget -= stroke.length
  }
}

function emitChange(): void {
  const s = sim
  count.value = s.strokes.length
  emit('change', s.strokes.length ? toSvg(s.strokes, s.size.width, s.size.height) : null)
}

// Size the canvas to its box at the screen's pixel density.
function setup(): (() => void) | undefined {
  const wrap = wrapRef.value
  const canvas = canvasRef.value
  if (!(wrap && canvas)) {
    return
  }
  const s = sim
  const fitCanvas = () => {
    const rect = wrap.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 3)
    s.size = { width: rect.width, height: rect.height }
    canvas.width = Math.round(rect.width * dpr)
    canvas.height = Math.round(rect.height * dpr)
    canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0)
    redraw()
  }
  fitCanvas()
  const observer = new ResizeObserver(fitCanvas)
  observer.observe(wrap)
  const query = window.matchMedia('(prefers-reduced-motion: reduce)')
  s.reduceMotion = query.matches
  const onMotion = () => {
    s.reduceMotion = query.matches
  }
  query.addEventListener('change', onMotion)
  return () => {
    observer.disconnect()
    query.removeEventListener('change', onMotion)
    cancelAnimationFrame(s.raf)
    s.raf = 0
  }
}

onMounted(() => {
  teardown = setup()
})
onBeforeUnmount(() => {
  teardown?.()
  teardown = undefined
})

// One step of the pen: the tip springs towards the pointer, and lays down
// a point when it has travelled far enough, sized by its speed.
function stepPen(): number {
  const s = sim
  const ax = (s.targetX - s.x) * TIP_STIFFNESS - s.vx * TIP_DAMPING
  const ay = (s.targetY - s.y) * TIP_STIFFNESS - s.vy * TIP_DAMPING
  s.vx += ax * STEP
  s.vy += ay * STEP
  s.x += s.vx * STEP
  s.y += s.vy * STEP
  const speed = Math.hypot(s.vx, s.vy)
  const pressure = s.usesPressure ? 0.45 + s.pressure * 0.9 : 1
  const goal
    = (MAX_WIDTH
      - (MAX_WIDTH - MIN_WIDTH) * clamp(speed / SPEED_FOR_MIN, 0, 1))
    * pressure
  s.width += (goal - s.width) * WIDTH_EASE
  const stroke = s.strokes.at(-1)
  const prev = stroke?.at(-1)
  if (stroke && prev && Math.hypot(s.x - prev.x, s.y - prev.y) >= MIN_GAP) {
    stroke.push({ x: s.x, y: s.y, w: s.width })
  }
  return speed
}

/** Stops the pen settling after a lift, leaving the stroke where it is. */
function stopSettling(): boolean {
  const s = sim
  if (!s.raf) {
    return false
  }
  cancelAnimationFrame(s.raf)
  s.raf = 0
  s.last = 0
  s.carry = 0
  return true
}

function tick(now: number): void {
  const s = sim
  s.raf = 0
  const elapsed = s.last ? Math.min((now - s.last) / 1000, 0.05) : STEP
  s.last = now
  s.carry += elapsed
  let speed = 0
  while (s.carry >= STEP) {
    speed = stepPen()
    s.carry -= STEP
  }
  const ctx = context()
  const stroke = s.strokes.at(-1)
  if (ctx && stroke) {
    // Only the new ink; the point before it is repainted to join up.
    paint(ctx, stroke, s.painted - 1, stroke.length, true)
    s.painted = stroke.length
  }
  const caughtUp
    = Math.hypot(s.targetX - s.x, s.targetY - s.y) < 0.3 && speed < 5
  if (s.held || !caughtUp) {
    s.raf = requestAnimationFrame(tick)
    return
  }
  // The pen has lifted and caught up: close the stroke with its tail
  // taper, and report the signature.
  s.last = 0
  redraw()
  emitChange()
}

function localPoint(event: PointerEvent): { x: number, y: number } {
  const rect = wrapRef.value?.getBoundingClientRect()
  return rect
    ? { x: event.clientX - rect.left, y: event.clientY - rect.top }
    : { x: 0, y: 0 }
}

function handlePointerDown(event: PointerEvent): void {
  const s = sim
  if (clearing.value || (event.pointerType === 'mouse' && event.button !== 0)) {
    return
  }
  event.preventDefault()
  const target = event.currentTarget as HTMLCanvasElement
  target.setPointerCapture(event.pointerId)
  // Still settling the last stroke: finish it at once.
  if (stopSettling()) {
    emitChange()
  }
  const p = localPoint(event)
  s.held = true
  s.usesPressure = event.pointerType === 'pen'
  s.pressure = event.pressure || 0.5
  s.x = p.x
  s.y = p.y
  s.targetX = p.x
  s.targetY = p.y
  s.vx = 0
  s.vy = 0
  s.width = MAX_WIDTH
  s.strokes.push([{ x: p.x, y: p.y, w: MAX_WIDTH }])
  s.painted = 0
  redraw()
  drawing.value = true
  s.raf = requestAnimationFrame(tick)
}

function handlePointerMove(event: PointerEvent): void {
  const s = sim
  if (!s.held) {
    return
  }
  const p = localPoint(event)
  s.targetX = p.x
  s.targetY = p.y
  if (s.usesPressure) {
    s.pressure = event.pressure
  }
  if (s.reduceMotion) {
    // No trailing tip: the ink goes exactly where the pointer is.
    s.x = p.x
    s.y = p.y
    s.vx = 0
    s.vy = 0
  }
}

function handlePointerUp(): void {
  const s = sim
  if (!s.held) {
    return
  }
  s.held = false
  drawing.value = false
  if (!s.raf) {
    s.raf = requestAnimationFrame(tick)
  }
}

function undo(): void {
  const s = sim
  if (s.held || s.clearing || !s.strokes.length) {
    return
  }
  // Otherwise the settling pen would keep inking the stroke before it.
  stopSettling()
  s.strokes.pop()
  redraw()
  emitChange()
}

// The ink lifts off in the reverse of the order it went down.
function clear(): void {
  const s = sim
  if (s.held || s.clearing || !s.strokes.length) {
    return
  }
  stopSettling()
  const done = () => {
    s.strokes = []
    s.clearing = false
    redraw()
    clearing.value = false
    emitChange()
  }
  if (s.reduceMotion) {
    done()
    return
  }
  s.clearing = true
  clearing.value = true
  const start = performance.now()
  const frame = (now: number) => {
    const t = clamp((now - start) / CLEAR_MS, 0, 1)
    // ease-in-out, so the last strokes don't snap away.
    const eased = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
    redraw(1 - eased)
    if (t < 1) {
      s.raf = requestAnimationFrame(frame)
    }
    else {
      s.raf = 0
      done()
    }
  }
  s.raf = requestAnimationFrame(frame)
}

function handleKeyDown(event: KeyboardEvent): void {
  if (event.key === 'z' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault()
    undo()
  }
  else if (event.key === 'Backspace' || event.key === 'Delete') {
    event.preventDefault()
    clear()
  }
}
</script>

<template>
  <!-- Keyboard shortcuts for undo and clear while the pad has focus. -->
  <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
  <div
    :class="cn(
      'w-full max-w-[380px] select-none overflow-hidden rounded-2xl border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
      $props.class,
    )"
    @keydown="handleKeyDown"
  >
    <div ref="wrap" class="relative h-[200px]">
      <!-- The line to sign on. -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-6 bottom-12 flex items-end gap-2 border-zinc-300 border-b pb-1.5 dark:border-zinc-700"
      >
        <span class="text-lg text-zinc-500 leading-none dark:text-zinc-400">
          ×
        </span>
        <span
          :class="cn(
            'text-sm text-zinc-500 transition-[opacity,filter] duration-200 ease-out dark:text-zinc-400',
            count === 0 && !drawing ? 'opacity-100 blur-0' : 'opacity-0 blur-[2px]',
          )"
        >
          Sign here
        </span>
      </div>
      <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
      <canvas
        ref="canvas"
        :aria-label="`${label}${count ? `, ${count} stroke${count === 1 ? '' : 's'}` : ', empty'}`"
        class="absolute inset-0 h-full w-full cursor-crosshair touch-none focus-visible:outline-2 focus-visible:outline-zinc-400 focus-visible:-outline-offset-2 dark:hue-rotate-180 dark:invert"
        role="img"
        tabindex="0"
        @lostpointercapture="handlePointerUp"
        @pointercancel="handlePointerUp"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="handlePointerUp"
      />
    </div>
    <div class="flex items-center justify-between gap-3 border-zinc-200 border-t px-4 py-2.5 dark:border-zinc-800">
      <p aria-live="polite" class="truncate text-sm text-zinc-500 dark:text-zinc-400">
        {{ count ? 'Signed' : 'Draw your signature' }}
      </p>
      <div class="flex shrink-0 gap-1">
        <button
          class="rounded-md px-2.5 py-1 text-sm text-zinc-600 transition-colors duration-150 ease-out hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-zinc-400 disabled:pointer-events-none disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
          :disabled="!count || clearing"
          type="button"
          @click="undo"
        >
          Undo
        </button>
        <button
          class="rounded-md px-2.5 py-1 text-sm text-zinc-600 transition-colors duration-150 ease-out hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-zinc-400 disabled:pointer-events-none disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
          :disabled="!count || clearing"
          type="button"
          @click="clear"
        >
          Clear
        </button>
      </div>
    </div>
  </div>
</template>
