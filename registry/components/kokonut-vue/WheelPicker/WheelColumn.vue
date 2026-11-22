<!-- One drum column (internal to WheelPicker). Ported from Kokonut UI's wheel-picker (https://kokonutui.com/docs/inputs/wheel-picker, MIT). -->
<script setup lang="ts">
import type { AnimationPlaybackControls } from 'motion-v'
import type { WheelColumn, WheelOption } from './wheel'
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import {
  COAST,
  damp,
  hapticTick,
  ITEM_ANGLE,
  ITEM_HEIGHT,
  MAX_OVERSCROLL,
  mod,
  RADIUS,
  TAP_SLOP,
  VELOCITY_WINDOW_MS,
  VIEW_HEIGHT,
  WINDOW,
} from './wheel'
import WheelDrum from './WheelDrum.vue'

const props = defineProps<{
  /** The column to render. */
  column: WheelColumn
  /** Value of the selected option. */
  selected: string | undefined
}>()

const emit = defineEmits<{
  /** Called once the wheel comes to rest on an option. */
  select: [value: string]
}>()

const count = computed(() => props.column.options.length)
const loop = computed(() => props.column.loop ?? false)
const selectedIndex = computed(() => Math.max(
  props.column.options.findIndex(option => option.value === props.selected),
  0,
))
const reduceMotion = useReducedMotion()

// Position on the drum in rows. A looping wheel uses an unbounded
// "virtual" index so it can spin forever; the option is index mod count.
const position = useMotionValue(selectedIndex.value)
const center = ref(selectedIndex.value)
let animation: AnimationPlaybackControls | null = null
let pointerType = 'mouse'
let drag: {
  id: number
  startY: number
  startPosition: number
  moved: boolean
  samples: { t: number, v: number }[]
} | null = null
const columnRef = useTemplateRef<HTMLDivElement>('column')

const drum = useTransform(
  position,
  (p: number) => `translateZ(${-RADIUS}px) rotateX(${p * ITEM_ANGLE}deg)`,
)

function optionAt(index: number): WheelOption {
  return props.column.options[mod(index, count.value)]!
}

useMotionValueEvent(position, 'change', (p: number) => {
  const rounded = Math.round(p)
  if (rounded !== center.value) {
    center.value = rounded
    if (pointerType === 'touch') {
      hapticTick()
    }
  }
})

// Follow the selection when it changes from outside (controlled value,
// keyboard, another column re-rendering the parent).
watch([selectedIndex, count, loop], () => {
  if (drag || animation) {
    return
  }
  const current = mod(Math.round(position.get()), count.value)
  if (current === selectedIndex.value) {
    return
  }
  // Take the short way round on a looping wheel.
  let delta = selectedIndex.value - current
  if (loop.value && Math.abs(delta) > count.value / 2) {
    delta -= Math.sign(delta) * count.value
  }
  position.jump(Math.round(position.get()) + delta)
}, { flush: 'post' })

onBeforeUnmount(() => animation?.stop())

function settle(): void {
  animation = null
  emit('select', optionAt(Math.round(position.get())).value)
}

function clampIndex(index: number): number {
  return loop.value ? index : Math.min(Math.max(index, 0), count.value - 1)
}

function goTo(target: number): void {
  animation?.stop()
  animation = null
  if (reduceMotion.value) {
    position.jump(target)
    settle()
    return
  }
  animation = animate(position, target, {
    type: 'spring',
    duration: 0.4,
    bounce: 0.15,
    restDelta: 0.001,
    onComplete: settle,
  })
}

// Past the ends of a non-looping wheel the drum keeps following the
// finger, but less and less, then springs back on release.
function withOverscroll(raw: number): number {
  if (loop.value) {
    return raw
  }
  if (raw < 0) {
    return -damp(-raw, MAX_OVERSCROLL)
  }
  if (raw > count.value - 1) {
    return count.value - 1 + damp(raw - (count.value - 1), MAX_OVERSCROLL)
  }
  return raw
}

function handlePointerDown(event: PointerEvent): void {
  if (drag) {
    return
  }
  if (event.pointerType === 'mouse' && event.button !== 0) {
    return
  }
  animation?.stop()
  animation = null
  pointerType = event.pointerType;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  drag = {
    id: event.pointerId,
    startY: event.clientY,
    startPosition: position.get(),
    moved: false,
    samples: [{ t: event.timeStamp, v: position.get() }],
  }
}

function handlePointerMove(event: PointerEvent): void {
  const current = drag
  if (!current || current.id !== event.pointerId) {
    return
  }
  const dy = event.clientY - current.startY
  if (!current.moved && Math.abs(dy) < TAP_SLOP) {
    return
  }
  current.moved = true
  const raw = current.startPosition - dy / ITEM_HEIGHT
  position.set(withOverscroll(raw))
  current.samples.push({ t: event.timeStamp, v: raw })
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

  if (!current.moved && event.type !== 'pointerup') {
    // Cancelled before it became a drag: settle where it is.
    goTo(clampIndex(Math.round(position.get())))
    return
  }
  if (!current.moved) {
    // A tap: turn to the row under the finger. asin undoes the drum's
    // foreshortening, so rows near the edges are hit accurately too.
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
    const offsetY = event.clientY - (rect.top + rect.height / 2)
    const ratio = Math.max(-1, Math.min(1, offsetY / RADIUS))
    const rows = Math.round((Math.asin(ratio) * 180) / Math.PI / ITEM_ANGLE)
    goTo(clampIndex(Math.round(position.get()) + rows))
    return
  }

  const first = current.samples[0]!
  const last = current.samples.at(-1) ?? first
  const elapsed = (last.t - first.t) / 1000
  // Holding still before letting go is a placement, not a flick.
  const paused = event.timeStamp - last.t > VELOCITY_WINDOW_MS
  const velocity = elapsed > 0 && !paused ? (last.v - first.v) / elapsed : 0
  const p = position.get()
  const outOfBounds = !loop.value && (p < 0 || p > count.value - 1)

  if (reduceMotion.value || outOfBounds || Math.abs(velocity) < 2) {
    goTo(clampIndex(Math.round(p)))
    return
  }
  // A flick spins the drum, slows down, and lands exactly on a row. On a
  // non-looping wheel it bounces off the end if it runs out of options.
  animation?.stop()
  // Project where the flick would coast to, land that on a whole row,
  // then spring there carrying the release velocity. Critically damped, so
  // it decelerates smoothly; past a non-looping end it overshoots slightly
  // and settles back, which reads as a bounce.
  const target = clampIndex(Math.round(p + velocity * COAST))
  animation = animate(position, target, {
    type: 'spring',
    velocity,
    stiffness: 140,
    damping: 24,
    restDelta: 0.005,
    onComplete: settle,
  })
}

// Keyboard steps are instant: they repeat quickly, and a spin per press
// would always be a step behind.
function handleKeyDown(event: KeyboardEvent): void {
  const index = Math.round(position.get())
  const moves: Record<string, number> = {
    ArrowUp: 1,
    ArrowDown: -1,
    PageUp: 5,
    PageDown: -5,
  }
  let target: number
  if (event.key === 'Home') {
    target = index - mod(index, count.value)
  }
  else if (event.key === 'End') {
    target = index - mod(index, count.value) + count.value - 1
  }
  else if (event.key in moves) {
    target = clampIndex(index + moves[event.key]!)
  }
  else {
    return
  }
  event.preventDefault()
  animation?.stop()
  pointerType = 'keyboard'
  position.jump(target)
  settle()
}

// Wheel and trackpad scrolling turn the drum, then it settles on the
// nearest row once the scrolling stops. The listener is attached once and
// reads the latest props, so a re-render mid-scroll (the drum crossing a
// row) can't drop the pending settle.
let removeWheel: (() => void) | null = null
onMounted(() => {
  const node = columnRef.value
  if (!node) {
    return
  }
  let timer: number | undefined
  const onWheel = (event: WheelEvent): void => {
    event.preventDefault()
    animation?.stop()
    animation = null
    pointerType = 'mouse'
    const raw = position.get() + (event.deltaY / ITEM_HEIGHT) * 0.4
    position.set(
      loop.value
        ? raw
        : Math.min(Math.max(raw, -0.4), count.value - 1 + 0.4),
    )
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      goTo(clampIndex(Math.round(position.get())))
    }, 120)
  }
  node.addEventListener('wheel', onWheel, { passive: false })
  removeWheel = () => {
    node.removeEventListener('wheel', onWheel)
    window.clearTimeout(timer)
  }
})
onBeforeUnmount(() => removeWheel?.())

const rows = computed(() => {
  const list: number[] = []
  for (let i = center.value - WINDOW; i <= center.value + WINDOW; i++) {
    if (loop.value || (i >= 0 && i < count.value)) {
      list.push(i)
    }
  }
  return list
})
</script>

<template>
  <!-- eslint-disable-next-line vue-a11y/no-noninteractive-element-to-interactive-role -->
  <div
    ref="column"
    :aria-label="column.label"
    :aria-valuemax="count - 1"
    :aria-valuemin="0"
    :aria-valuenow="selectedIndex"
    :aria-valuetext="column.options[selectedIndex]?.label"
    :class="cn(
      'relative cursor-grab touch-none rounded-lg outline-none active:cursor-grabbing',
      'focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-inset dark:focus-visible:ring-zinc-400',
      column.className ?? 'w-16',
    )"
    role="spinbutton"
    :style="{ height: `${VIEW_HEIGHT}px` }"
    tabindex="0"
    @keydown="handleKeyDown"
    @lostpointercapture="handlePointerUp"
    @pointercancel="handlePointerUp"
    @pointerdown="handlePointerDown"
    @pointermove="handlePointerMove"
    @pointerup="handlePointerUp"
  >
    <!-- The fade sits on an inner layer so the focus ring stays crisp. -->
    <div
      class="absolute inset-0"
      style="mask-image: linear-gradient(to bottom, transparent, #000 34%, #000 66%, transparent)"
    >
      <WheelDrum
        :drum="drum"
        :option-at="optionAt"
        row-class-name="text-zinc-500 dark:text-zinc-400"
        :rows="rows"
      />
      <WheelDrum
        clip
        :drum="drum"
        :option-at="optionAt"
        row-class-name="font-medium text-zinc-900 dark:text-zinc-50"
        :rows="rows"
      />
    </div>
  </div>
</template>
