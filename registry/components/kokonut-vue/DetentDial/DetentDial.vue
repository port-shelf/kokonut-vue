<!--
  Detent Dial: rotary knob that clicks from notch to notch and coasts when flicked. Drag round it, use the arrow keys or the wheel while it has focus, double-click to reset.
  Ported from Kokonut UI's detent-dial (https://kokonutui.com/docs/inputs/detent-dial, MIT).
-->
<script setup lang="ts">
import type { AnimationPlaybackControls } from 'motion-v'
import type { HTMLAttributes } from 'vue'
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from 'motion-v'
import { onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import {
  clamp,
  COAST,
  damp,
  DEAD_ZONE,
  DETENT_PULL,
  FLICK_THRESHOLD,
  hapticTick,
  MAX_OVERSHOOT,
  MAX_TICKS,
  pointerAngle,
  polar,
  SETTLE_SPRING,
  snap,
  START_ANGLE,
  SWEEP,
  VELOCITY_WINDOW_MS,
  WAVE_HEIGHT,
  WAVE_WIDTH,
} from './dial'
import RollingValue from './RollingValue.vue'

export interface DetentDialProps {
  /** Accessible name, also shown inside the knob. */
  label?: string
  min?: number
  max?: number
  step?: number
  /** Initial value when uncontrolled. Double-clicking the knob returns here. */
  defaultValue?: number
  /** Controlled value. */
  value?: number
  /** Formats the readout, the end labels and `aria-valuetext`. */
  formatValue?: (value: number) => string
  /** Diameter in px. */
  size?: number
  disabled?: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<DetentDialProps>(), {
  label: 'Temperature',
  min: 16,
  max: 30,
  step: 0.5,
  defaultValue: 21,
  value: undefined,
  formatValue: (v: number) => `${v.toFixed(1)}°`,
  size: 240,
  disabled: false,
})

const emit = defineEmits<{
  /** Called with the new value each time the dial crosses into a new notch. */
  'valueChange': [value: number]
  /** Called with the new value each time the dial crosses into a new notch, so `v-model:value` works. */
  'update:value': [value: number]
}>()

const labelId = useId()
const knobRef = useTemplateRef<HTMLDivElement>('knob')
const tickRefs: (SVGLineElement | null)[] = []
// The length last written to each tick, so a frame only touches the few
// ticks the swell is actually passing over.
const tickLengths: number[] = []
const reduceMotion = useReducedMotion()

const initial = clamp(props.value ?? props.defaultValue, props.min, props.max)
const value = ref(initial)
const direction = ref<1 | -1>(1)
const grabbing = ref(false)
let committed = initial
let pointerType = 'mouse'

// The raw, unsnapped position in value units. It can run past min/max
// while winding; everything visual is derived from it.
const raw = useMotionValue(initial)
let animation: AnimationPlaybackControls | null = null
let drag: {
  id: number
  // Measured once on grab: reading layout on every move forces the
  // browser to recalculate it after each frame's writes.
  rect: DOMRect
  lastAngle: number
  samples: { t: number, v: number }[]
} | null = null

const rotation = useTransform(raw, (r) => {
  const range = props.max - props.min
  const degPerUnit = range === 0 ? 0 : SWEEP / range
  if (r < props.min) {
    return START_ANGLE - damp((props.min - r) * degPerUnit, MAX_OVERSHOOT)
  }
  if (r > props.max) {
    return START_ANGLE + SWEEP + damp((r - props.max) * degPerUnit, MAX_OVERSHOOT)
  }
  const notch = snap(r, props.min, props.step)
  const pulled = notch + (r - notch) * (1 - DETENT_PULL)
  return START_ANGLE + (pulled - props.min) * degPerUnit
})

// Only re-render when the dial crosses into a new notch, not per frame.
useMotionValueEvent(raw, 'change', (r: number) => {
  const next = clamp(snap(r, props.min, props.step), props.min, props.max)
  if (next === committed) {
    return
  }
  direction.value = next > committed ? 1 : -1
  committed = next
  value.value = next
  emit('valueChange', next)
  emit('update:value', next)
  if (pointerType === 'touch') {
    hapticTick()
  }
})

// Follow a controlled value when the parent changes it.
watch([() => props.value, () => props.min, () => props.max], () => {
  if (props.value === undefined || drag) {
    return
  }
  const next = clamp(props.value, props.min, props.max)
  if (next !== committed) {
    animation?.stop()
    committed = next
    value.value = next
    raw.jump(next)
  }
}, { flush: 'post' })

function settleTo(target: number): void {
  animation?.stop()
  animation = animate(
    raw,
    target,
    reduceMotion.value ? { duration: 0 } : SETTLE_SPRING,
  )
}

// Keyboard and wheel steps jump straight to the value. They repeat fast,
// and an animation on each would trail behind the input.
function stepBy(delta: number): void {
  animation?.stop()
  const target = clamp(snap(committed + delta, props.min, props.step), props.min, props.max)
  pointerType = 'keyboard'
  raw.jump(target)
}

function handlePointerDown(event: PointerEvent): void {
  if (props.disabled || drag) {
    return
  }
  if (event.pointerType === 'mouse' && event.button !== 0) {
    return
  }
  const target = event.currentTarget as HTMLElement
  const rect = target.getBoundingClientRect()
  const { angle } = pointerAngle(event, rect)
  animation?.stop()
  pointerType = event.pointerType
  target.setPointerCapture(event.pointerId)
  drag = {
    id: event.pointerId,
    rect,
    lastAngle: angle,
    samples: [{ t: event.timeStamp, v: raw.get() }],
  }
  grabbing.value = true
}

function handlePointerMove(event: PointerEvent): void {
  const current = drag
  if (!current || current.id !== event.pointerId) {
    return
  }
  const range = props.max - props.min
  const { angle, distance } = pointerAngle(event, current.rect)
  if (distance < DEAD_ZONE) {
    current.lastAngle = angle
    return
  }
  // Unwrap so crossing 6 o'clock doesn't read as a 360° jump.
  let delta = angle - current.lastAngle
  if (delta > 180) {
    delta -= 360
  }
  else if (delta < -180) {
    delta += 360
  }
  current.lastAngle = angle
  const next = raw.get() + (delta / SWEEP) * range
  raw.set(next)
  current.samples.push({ t: event.timeStamp, v: next })
  while (
    current.samples.length > 2
    && event.timeStamp - current.samples[0]!.t > VELOCITY_WINDOW_MS
  ) {
    current.samples.shift()
  }
}

function handlePointerUp(event: PointerEvent): void {
  const current = drag
  if (!current || current.id !== event.pointerId) {
    return
  }
  drag = null
  grabbing.value = false

  const { min, max, step } = props
  const range = max - min
  const first = current.samples[0]!
  const last = current.samples.at(-1) ?? first
  const elapsed = (last.t - first.t) / 1000
  // Holding still before letting go is a placement, not a flick.
  const paused = event.timeStamp - last.t > VELOCITY_WINDOW_MS
  const velocity = elapsed > 0 && !paused ? (last.v - first.v) / elapsed : 0
  const position = raw.get()
  const inBounds = position >= min && position <= max

  if (
    reduceMotion.value
    || !inBounds
    || Math.abs(velocity) < range * FLICK_THRESHOLD
  ) {
    settleTo(clamp(snap(position, min, step), min, max))
    return
  }
  // A flick coasts, slows down, and lands on a notch. If it runs out of
  // room it bounces off the end instead of stopping dead.
  animation?.stop()
  // Project where the flick would coast to, land that on a notch, then
  // spring there carrying the release velocity. If the projection runs
  // past an end, the spring overshoots it a little and settles back.
  const target = clamp(
    snap(position + velocity * COAST, min, step),
    min,
    max,
  )
  animation = animate(raw, target, {
    type: 'spring',
    velocity,
    stiffness: 140,
    damping: 24,
    restDelta: 0.005,
  })
}

function handleKeyDown(event: KeyboardEvent): void {
  if (props.disabled) {
    return
  }
  const { min, max, step } = props
  const big = Math.max(step, snap((max - min) / 10, 0, step))
  const keySteps: Record<string, number> = {
    ArrowUp: step,
    ArrowRight: step,
    ArrowDown: -step,
    ArrowLeft: -step,
    PageUp: big,
    PageDown: -big,
    Home: min - committed,
    End: max - committed,
  }
  if (!(event.key in keySteps)) {
    return
  }
  event.preventDefault()
  stepBy(keySteps[event.key]!)
}

function handleDoubleClick(): void {
  if (!props.disabled) {
    pointerType = 'mouse'
    settleTo(clamp(props.defaultValue, props.min, props.max))
  }
}

// The wheel only turns the dial once it has focus, so scrolling the page
// past it never changes the value by accident. The listener is attached
// once and reads the latest props.
let removeWheel: (() => void) | null = null
onMounted(() => {
  const knob = knobRef.value
  if (!knob) {
    return
  }
  let accumulated = 0
  const onWheel = (event: WheelEvent): void => {
    if (props.disabled || document.activeElement !== knob) {
      return
    }
    event.preventDefault()
    accumulated += event.deltaY
    // Trackpads send many tiny deltas; one notch per ~40px of scroll.
    while (Math.abs(accumulated) >= 40) {
      const sign = Math.sign(accumulated)
      accumulated -= sign * 40
      stepBy(-sign * props.step)
    }
  }
  knob.addEventListener('wheel', onWheel, { passive: false })
  removeWheel = () => knob.removeEventListener('wheel', onWheel)
})

onBeforeUnmount(() => {
  removeWheel?.()
  animation?.stop()
})

function tickCountNow(): number {
  return Math.max(1, Math.min(Math.round((props.max - props.min) / props.step), MAX_TICKS))
}

// Ticks swell as the indicator passes them, following its exact angle
// (not the snapped value), so a wave travels round the ring as you turn.
function tickLength(i: number, indicatorAngle: number): number {
  const tickCount = tickCountNow()
  const angle = START_ANGLE + (i / tickCount) * SWEEP
  // Min, mid and max read as the scale's anchors, like a ruler's inch marks.
  const anchor = i === 0 || i === tickCount || i * 2 === tickCount
  const major = i % 5 === 0
  let base = 6
  if (anchor) {
    base = 14
  }
  else if (major) {
    base = 10
  }
  const distance = (angle - indicatorAngle) / WAVE_WIDTH
  // Rounded to a tenth of a pixel: finer changes aren't visible, and
  // skipping them leaves most ticks untouched on any given frame.
  return (
    Math.round((base + WAVE_HEIGHT * Math.exp(-distance * distance)) * 10) / 10
  )
}

function tickGeometry(i: number, length: number): { a: { x: number, y: number }, b: { x: number, y: number } } {
  const angle = START_ANGLE + (i / tickCountNow()) * SWEEP
  const center = props.size / 2
  const outer = props.size / 2 - 6
  return {
    a: polar(center, center, outer - length, angle),
    b: polar(center, center, outer, angle),
  }
}

interface Tick {
  i: number
  lit: boolean
  current: boolean
  x1: number
  y1: number
  x2: number
  y2: number
}

/** The ticks as drawn now; remembers the length each one was drawn with. */
function renderTicks(): Tick[] {
  const tickCount = tickCountNow()
  const range = props.max - props.min
  const valueFraction = range === 0 ? 0 : (value.value - props.min) / range
  const activeTick = Math.round(valueFraction * tickCount)
  return Array.from({ length: tickCount + 1 }, (_, i) => {
    const length = tickLength(i, rotation.get())
    tickLengths[i] = length
    const { a, b } = tickGeometry(i, length)
    return { i, lit: i <= activeTick, current: i === activeTick, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
  })
}

function endLabel(angle: number): { left: string, top: string } {
  const center = props.size / 2
  const { x, y } = polar(center, center, props.size / 2 - 6 + 2, angle)
  return { left: `${x}px`, top: `${y}px` }
}

// Written straight to the lines each frame; no re-render while turning.
useMotionValueEvent(rotation, 'change', (indicatorAngle: number) => {
  const tickCount = tickCountNow()
  for (let i = 0; i <= tickCount; i++) {
    const line = tickRefs[i]
    const length = tickLength(i, indicatorAngle)
    if (!line || tickLengths[i] === length) {
      continue
    }
    tickLengths[i] = length
    const { a } = tickGeometry(i, length)
    line.setAttribute('x1', String(a.x))
    line.setAttribute('y1', String(a.y))
  }
})
</script>

<template>
  <div
    :class="cn(
      'relative select-none',
      disabled && 'opacity-50',
      props.class,
    )"
    :style="{ width: `${size}px`, height: `${size}px` }"
  >
    <svg
      aria-hidden="true"
      class="absolute inset-0"
      :height="size"
      :viewBox="`0 0 ${size} ${size}`"
      :width="size"
    >
      <line
        v-for="tick in renderTicks()"
        :key="tick.i"
        :ref="(node) => { tickRefs[tick.i] = node as SVGLineElement | null }"
        :class="cn(
          'transition-[stroke] duration-150',
          tick.current && 'stroke-orange-600 dark:stroke-orange-400',
          !tick.current
            && (tick.lit
              ? 'stroke-zinc-900 dark:stroke-zinc-100'
              : 'stroke-zinc-300 dark:stroke-zinc-700'),
        )"
        stroke-linecap="round"
        :stroke-width="tick.current ? 2 : 1.5"
        :x1="tick.x1"
        :x2="tick.x2"
        :y1="tick.y1"
        :y2="tick.y2"
      />
    </svg>

    <span
      aria-hidden="true"
      class="absolute -translate-x-1/2 text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400"
      :style="endLabel(START_ANGLE - 12)"
    >{{ formatValue(min) }}</span>
    <span
      aria-hidden="true"
      class="absolute -translate-x-1/2 text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400"
      :style="endLabel(START_ANGLE + SWEEP + 12)"
    >{{ formatValue(max) }}</span>

    <!-- eslint-disable-next-line vue-a11y/interactive-supports-focus -->
    <div
      ref="knob"
      :aria-disabled="disabled || undefined"
      :aria-labelledby="labelId"
      :aria-valuemax="max"
      :aria-valuemin="min"
      :aria-valuenow="value"
      :aria-valuetext="formatValue(value)"
      :class="cn(
        'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 touch-none rounded-full outline-none',
        'border border-zinc-200 bg-white shadow-[0_1px_2px_rgb(0_0_0/0.06),0_12px_32px_-12px_rgb(0_0_0/0.25)] dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-[0_1px_2px_rgb(0_0_0/0.4),0_12px_32px_-12px_rgb(0_0_0/0.8)]',
        'transition-[border-color] duration-150 focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-4 focus-visible:ring-offset-white dark:focus-visible:ring-zinc-400 dark:focus-visible:ring-offset-zinc-950',
        grabbing
          ? 'cursor-grabbing border-zinc-300 dark:border-zinc-700'
          : 'cursor-grab',
        disabled && 'cursor-not-allowed',
      )"
      role="slider"
      :style="{ width: `${size * 0.64}px`, height: `${size * 0.64}px` }"
      :tabindex="disabled ? -1 : 0"
      @dblclick="handleDoubleClick"
      @keydown="handleKeyDown"
      @lostpointercapture="handlePointerUp"
      @pointercancel="handlePointerUp"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
    >
      <!-- Only the indicator turns; the readout stays upright. -->
      <motion.div
        aria-hidden="true"
        class="absolute inset-0"
        :style="{ rotate: rotation }"
      >
        <span class="absolute top-2.5 left-1/2 h-3 w-[3px] -translate-x-1/2 rounded-full bg-zinc-900 dark:bg-zinc-100" />
      </motion.div>

      <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span
          :id="labelId"
          class="text-xs text-zinc-500 dark:text-zinc-400"
        >{{ label }}</span>
        <RollingValue
          :direction="direction"
          :reduce-motion="Boolean(reduceMotion)"
          :text="formatValue(value)"
        />
      </div>
    </div>
  </div>
</template>
