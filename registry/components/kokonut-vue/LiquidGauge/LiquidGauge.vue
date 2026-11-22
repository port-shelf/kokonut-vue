<!--
  Liquid Gauge: a usage meter filled with liquid that sloshes, ripples and bubbles, built on a wave simulation.
  Ported from Kokonut UI's liquid-gauge (https://kokonutui.com/docs/cards/liquid-gauge, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Bubble } from './liquid'
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import GaugeText from './GaugeText.vue'
import { BUBBLE_RATE, BUBBLES, clamp, COLUMNS, drawBubbles, flatPolygon, haptic, LEVEL_DAMPING, LEVEL_STIFFNESS, MAX_WAVE, REST_EPSILON, RESTORE, RIM, setText, SLOSH, SPREAD, STEP, STIR, SURFACE_DAMPING, surfacePolygon } from './liquid'

export interface LiquidGaugeProps {
  /** Controlled fill, 0 to 100. */
  value?: number
  /** Initial fill when uncontrolled. */
  defaultValue?: number
  /** Turns the gauge into a read-only display. */
  readOnly?: boolean
  label?: string
  /** Capacity shown in the subline, in `unit`. */
  total?: number
  unit?: string
  /** From this fill on, the liquid turns red. */
  warnAt?: number
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<LiquidGaugeProps>(), {
  defaultValue: 72,
  readOnly: false,
  label: 'Storage',
  total: 128,
  unit: 'GB',
  warnAt: 90,
})

const emit = defineEmits<{
  /** Called with the new fill (a whole number from 0 to 100) when the user changes it. */
  'valueChange': [value: number]
  /** Same as `valueChange`, so `v-model:value` works. */
  'update:value': [value: number]
}>()

const internal = shallowRef(props.defaultValue)
const value = computed(() => clamp(props.value ?? internal.value, 0, 100))
const dragging = shallowRef(false)
// The level, its readout and the surface are written by the simulation;
// they are rendered once, from the first value, and left alone.
const initial = value.value

const root = useTemplateRef<HTMLDivElement>('root')
const liquid = useTemplateRef<HTMLDivElement>('liquid')
const rim = useTemplateRef<HTMLDivElement>('rim')
const bubbleNodes: (HTMLSpanElement | null)[] = []
const percentNodes: (HTMLSpanElement | null)[] = []
const usedNodes: (HTMLSpanElement | null)[] = []

// The clip paths are written by the simulation, so they are never bound with
// `:style` (a re-render would write the bound value back). This directive gives
// them their first shape once, on the server as an inline style and on the
// client when the element is created.
interface InitialClip { value: number, lift: number }
const vInitialClip = {
  mounted(el: HTMLElement, binding: { value: InitialClip }): void {
    el.style.clipPath = flatPolygon(binding.value.value, binding.value.lift)
  },
  getSSRProps(binding: { value: InitialClip }): { style: { clipPath: string } } {
    return { style: { clipPath: flatPolygon(binding.value.value, binding.value.lift) } }
  },
}

interface Sim {
  heights: Float64Array
  speeds: Float64Array
  level: number
  levelSpeed: number
  target: number
  width: number
  height: number
  bubbles: Bubble[]
  spawn: number
  shown: number
  raf: number
  last: number
  carry: number
  time: number
  pointerX: number
  pointerId: number
  visible: boolean
  reduceMotion: boolean
}

const s: Sim = {
  heights: new Float64Array(COLUMNS),
  speeds: new Float64Array(COLUMNS),
  level: value.value,
  levelSpeed: 0,
  target: value.value,
  width: 0,
  height: 0,
  bubbles: Array.from({ length: BUBBLES }, (): Bubble => ({ x: 0, y: 0, r: 0, speed: 0, phase: 0, alive: false })),
  spawn: 0,
  shown: Math.round(value.value),
  raf: 0,
  last: 0,
  carry: 0,
  time: 0,
  pointerX: -1,
  pointerId: -1,
  visible: true,
  reduceMotion: false,
}

// Read inside the animation loop, which outlives the render it came from.
let totalNow = props.total

function setValue(next: number): void {
  const rounded = Math.round(clamp(next, 0, 100))
  if (props.value === undefined)
    internal.value = rounded
  emit('valueChange', rounded)
  emit('update:value', rounded)
}

function draw(): void {
  const { width, height } = s
  if (!(width && height))
    return
  const levelY = height * (1 - s.level / 100)
  if (liquid.value)
    liquid.value.style.clipPath = surfacePolygon(s.heights, levelY, width, height, 0)
  if (rim.value)
    rim.value.style.clipPath = surfacePolygon(s.heights, levelY, width, height, RIM)
  drawBubbles(s.bubbles, bubbleNodes, s.time)
  const shown = Math.round(clamp(s.level, 0, 100))
  if (shown !== s.shown) {
    s.shown = shown
    const used = ((shown / 100) * totalNow).toFixed(1)
    setText(percentNodes, String(shown))
    setText(usedNodes, used)
  }
}

function spawnBubbles(dt: number): void {
  // Only a climbing level makes bubbles, more the faster it climbs.
  s.spawn += Math.max(0, s.levelSpeed) * BUBBLE_RATE * dt
  while (s.spawn >= 1) {
    s.spawn -= 1
    const free = s.bubbles.find(b => !b.alive)
    if (!free) {
      s.spawn = 0
      break
    }
    free.alive = true
    free.x = s.width * (0.12 + Math.random() * 0.76)
    free.y = s.height - 6
    free.r = 1.5 + Math.random() * 2.5
    free.speed = 70 + Math.random() * 80
    free.phase = Math.random() * Math.PI * 2
  }
}

function advanceBubbles(dt: number): number {
  const levelY = s.height * (1 - s.level / 100)
  const column = (x: number): number => clamp(Math.round((x / s.width) * (COLUMNS - 1)), 0, COLUMNS - 1)
  let alive = 0
  for (const bubble of s.bubbles) {
    if (!bubble.alive)
      continue
    bubble.y -= bubble.speed * dt
    const i = column(bubble.x)
    // At the surface it pops, and leaves a tiny dimple behind.
    if (bubble.y - bubble.r <= levelY + s.heights[i]) {
      bubble.alive = false
      s.speeds[i] += bubble.r * 6
    }
    else {
      alive++
    }
  }
  return alive
}

function step(): number {
  const { heights, speeds } = s
  // Fill line spring.
  const force = (s.target - s.level) * LEVEL_STIFFNESS - s.levelSpeed * LEVEL_DAMPING
  s.levelSpeed += force * STEP
  s.level += s.levelSpeed * STEP
  // Surface springs, with walls that reflect.
  let energy = Math.abs(s.target - s.level) + Math.abs(s.levelSpeed) * 0.1
  for (let i = 0; i < COLUMNS; i++) {
    const left = heights[i > 0 ? i - 1 : i]
    const right = heights[i < COLUMNS - 1 ? i + 1 : i]
    const accel = (left + right - 2 * heights[i]) * SPREAD - heights[i] * RESTORE - speeds[i] * SURFACE_DAMPING
    speeds[i] += accel * STEP
  }
  for (let i = 0; i < COLUMNS; i++) {
    heights[i] = clamp(heights[i] + speeds[i] * STEP, -MAX_WAVE, MAX_WAVE)
    energy = Math.max(energy, Math.abs(heights[i]), Math.abs(speeds[i]) * 0.1)
  }
  s.time += STEP
  return energy
}

function tick(now: number): void {
  s.raf = 0
  const elapsed = s.last ? Math.min((now - s.last) / 1000, 0.05) : STEP
  s.last = now
  s.carry += elapsed
  let energy = 0
  while (s.carry >= STEP) {
    energy = Math.max(energy, step())
    s.carry -= STEP
  }
  spawnBubbles(elapsed)
  const bubbles = advanceBubbles(elapsed)
  draw()
  const busy = s.pointerId >= 0 || bubbles > 0 || energy > REST_EPSILON
  if (busy && s.visible) {
    s.raf = requestAnimationFrame(tick)
  }
  else {
    s.last = 0
    if (!busy) {
      // Settle exactly, so the resting surface is flat.
      s.level = s.target
      s.levelSpeed = 0
      s.heights.fill(0)
      s.speeds.fill(0)
      draw()
    }
  }
}

function wake(): void {
  if (!s.raf && s.visible)
    s.raf = requestAnimationFrame(tick)
}

// A new capacity rewrites the readout even when the level stays put.
watch(() => props.total, (total) => {
  totalNow = total
  s.shown = -1
  draw()
}, { flush: 'post' })

// A new value: the spring takes it from here.
watch(value, (next) => {
  if (s.target === next)
    return
  s.target = next
  if (s.reduceMotion) {
    s.level = next
    s.levelSpeed = 0
    draw()
    return
  }
  wake()
}, { flush: 'post' })

let cleanup: (() => void) | undefined

onMounted(() => {
  totalNow = props.total
  s.shown = -1
  draw()
  const el = root.value
  if (!el)
    return
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  s.reduceMotion = motion.matches
  const onMotion = (): void => {
    s.reduceMotion = motion.matches
  }
  motion.addEventListener('change', onMotion)

  const resize = new ResizeObserver(([entry]) => {
    s.width = entry.contentRect.width
    s.height = entry.contentRect.height
    draw()
  })
  resize.observe(el)

  // Offscreen or in a background tab, the loop waits.
  const pause = (): void => {
    if (!s.visible && s.raf) {
      cancelAnimationFrame(s.raf)
      s.raf = 0
      s.last = 0
    }
    else if (s.visible) {
      wake()
    }
  }
  let onScreen = true
  const intersection = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    s.visible = onScreen && !document.hidden
    pause()
  })
  intersection.observe(el)
  const onVisibility = (): void => {
    s.visible = onScreen && !document.hidden
    pause()
  }
  document.addEventListener('visibilitychange', onVisibility)

  cleanup = () => {
    motion.removeEventListener('change', onMotion)
    resize.disconnect()
    intersection.disconnect()
    document.removeEventListener('visibilitychange', onVisibility)
    cancelAnimationFrame(s.raf)
    s.raf = 0
  }
})

onBeforeUnmount(() => cleanup?.())

function valueAt(clientY: number): number {
  const rect = root.value?.getBoundingClientRect()
  if (!rect)
    return value.value
  return (1 - (clientY - rect.top) / rect.height) * 100
}

// Push the columns around x by `amount`, fading out over a few columns.
function disturb(clientX: number, amount: number, reach = 3): void {
  const rect = root.value?.getBoundingClientRect()
  if (!rect || s.reduceMotion)
    return
  const center = ((clientX - rect.left) / rect.width) * (COLUMNS - 1)
  for (let i = 0; i < COLUMNS; i++) {
    const falloff = 1 - Math.abs(i - center) / reach
    if (falloff > 0)
      s.speeds[i] += amount * falloff
  }
}

function handlePointerDown(event: PointerEvent): void {
  if (props.readOnly || (event.pointerType === 'mouse' && event.button !== 0))
    return
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  s.pointerId = event.pointerId
  s.pointerX = event.clientX
  dragging.value = true
  // The press itself lands like a drop.
  disturb(event.clientX, 260, 2.5)
  setValue(valueAt(event.clientY))
  wake()
}

function handlePointerMove(event: PointerEvent): void {
  const dx = s.pointerX < 0 ? 0 : event.clientX - s.pointerX
  s.pointerX = event.clientX
  if (s.reduceMotion) {
    if (s.pointerId === event.pointerId)
      setValue(valueAt(event.clientY))
    return
  }
  if (s.pointerId === event.pointerId) {
    // A sideways drag rocks the whole body: one side rises, the other
    // falls, and the springs carry it back and forth.
    for (let i = 0; i < COLUMNS; i++)
      s.speeds[i] += ((i / (COLUMNS - 1)) * 2 - 1) * dx * SLOSH
    setValue(valueAt(event.clientY))
    wake()
    return
  }
  // Hovering through the liquid stirs it, behind the cursor.
  const rect = root.value?.getBoundingClientRect()
  if (event.pointerType !== 'mouse' || !rect || dx === 0)
    return
  const levelY = rect.height * (1 - s.level / 100)
  if (event.clientY - rect.top > levelY + 8) {
    disturb(event.clientX, Math.abs(dx) * STIR, 2)
    wake()
  }
}

function handlePointerUp(event: PointerEvent): void {
  if (s.pointerId !== event.pointerId)
    return
  s.pointerId = -1
  dragging.value = false
  haptic()
  wake()
}

function handlePointerLeave(): void {
  if (s.pointerId < 0)
    s.pointerX = -1
}

const KEY_STEPS: Record<string, number> = {
  ArrowUp: 1,
  ArrowRight: 1,
  ArrowDown: -1,
  ArrowLeft: -1,
  PageUp: 10,
  PageDown: -10,
}

function handleKeyDown(event: KeyboardEvent): void {
  if (props.readOnly)
    return
  let next: number | undefined
  if (event.key in KEY_STEPS)
    next = value.value + KEY_STEPS[event.key] * (event.shiftKey ? 10 : 1)
  else if (event.key === 'Home')
    next = 0
  else if (event.key === 'End')
    next = 100
  if (next === undefined)
    return
  event.preventDefault()
  // A keyed change still lands with a small ripple.
  const rect = root.value?.getBoundingClientRect()
  if (rect)
    disturb(rect.left + rect.width / 2, next > value.value ? 120 : -120, 4)
  setValue(next)
  wake()
}

const warn = computed(() => value.value >= props.warnAt)
const status = computed(() => warn.value ? 'Almost full' : `${100 - Math.round(value.value)}% free`)
const used = computed(() => ((Math.round(value.value) / 100) * props.total).toFixed(1))
const initialUsed = computed(() => ((Math.round(initial) / 100) * props.total).toFixed(1))
</script>

<template>
  <!-- eslint-disable-next-line vue-a11y/interactive-supports-focus -->
  <div
    ref="root"
    :aria-label="label"
    aria-orientation="vertical"
    :aria-readonly="readOnly || undefined"
    :aria-valuemax="100"
    :aria-valuemin="0"
    :aria-valuenow="Math.round(value)"
    :aria-valuetext="`${Math.round(value)}%, ${used} of ${total} ${unit} used`"
    :class="cn(
      'relative h-[22.5rem] w-72 touch-none select-none overflow-hidden rounded-3xl border border-zinc-200 bg-white text-zinc-900 outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
      'focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950',
      !readOnly && (dragging ? 'cursor-grabbing' : 'cursor-ns-resize'),
      props.class,
    )"
    role="slider"
    :tabindex="readOnly ? -1 : 0"
    @keydown="handleKeyDown"
    @lostpointercapture="handlePointerUp"
    @pointercancel="handlePointerUp"
    @pointerdown="handlePointerDown"
    @pointerleave="handlePointerLeave"
    @pointermove="handlePointerMove"
    @pointerup="handlePointerUp"
  >
    <GaugeText
      :label="label"
      :status="status"
      :value="initial"
      :used="initialUsed"
      :total="total"
      :unit="unit"
      :percent-ref="(node) => { percentNodes[0] = node as HTMLSpanElement | null }"
      :used-ref="(node) => { usedNodes[0] = node as HTMLSpanElement | null }"
    />

    <!-- The meniscus, a lighter band just above the liquid. -->
    <div
      ref="rim"
      v-initial-clip="{ value: initial, lift: RIM }"
      aria-hidden="true"
      :class="cn(
        'pointer-events-none absolute inset-0 transition-colors duration-300 ease-out',
        warn ? 'bg-red-300 dark:bg-red-900' : 'bg-zinc-300 dark:bg-zinc-600',
      )"
    />

    <!-- The liquid, with a second copy of the text in its own colour. -->
    <div
      ref="liquid"
      v-initial-clip="{ value: initial, lift: 0 }"
      aria-hidden="true"
      :class="cn(
        'pointer-events-none absolute inset-0 transition-colors duration-300 ease-out',
        warn
          ? 'bg-red-500 text-white'
          : 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900',
      )"
    >
      <GaugeText
        :label="label"
        :status="status"
        :value="initial"
        :used="initialUsed"
        :total="total"
        :unit="unit"
        :percent-ref="(node) => { percentNodes[1] = node as HTMLSpanElement | null }"
        :used-ref="(node) => { usedNodes[1] = node as HTMLSpanElement | null }"
      />
      <span
        v-for="i in BUBBLES"
        :key="`bubble-${i}`"
        :ref="(node) => { bubbleNodes[i - 1] = node as HTMLSpanElement | null }"
        class="absolute top-0 left-0 size-2 rounded-full border border-current bg-current/20 opacity-0"
      />
    </div>
  </div>
</template>
