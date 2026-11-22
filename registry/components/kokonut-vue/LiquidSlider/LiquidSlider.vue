<!--
  Liquid Slider: a vertical slider you fill like a glass, with a sloshing surface and rising bubbles.
  Ported from Kokonut UI's liquid-slider (https://kokonutui.com/docs/inputs/liquid-slider, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Bubble } from './slider'
import { computed, onBeforeUnmount, onMounted, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import {
  bodyPath,
  clamp,
  COLUMN_X,
  COLUMNS,
  CX,
  DAMPING,
  EMPTY_Y,
  f,
  FLAT,
  FLOOR_Y,
  FULL_Y,
  GRAB,
  GRAB_MAX,
  GRAB_REACH,
  haptic,
  HEIGHT,
  heightAt,
  LEFT,
  LEVEL_DAMPING,
  LEVEL_STIFFNESS,
  levelToY,
  lipPath,
  MAX_BUBBLES,
  MAX_WAVE,
  RADIUS,
  REST_EPSILON,
  RIGHT,
  RIM_Y,
  RY,
  SPREAD,
  STEP,
  STIR,
  surfacePath,
  TENSION,
  VISCOSITY,
  WIDTH,
} from './slider'

export interface LiquidSliderProps {
  /** Controlled value. */
  value?: number
  /** Initial value when uncontrolled. */
  defaultValue?: number
  min?: number
  max?: number
  step?: number
  /** Shown after the number. */
  unit?: string
  label?: string
  /** Formats the readout and `aria-valuetext`. */
  formatValue?: (value: number) => string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<LiquidSliderProps>(), {
  value: undefined,
  defaultValue: 1250,
  min: 0,
  max: 2000,
  step: 50,
  unit: 'ml',
  label: 'Water today',
  formatValue: (value: number) => value.toLocaleString('en-US'),
})

const emit = defineEmits<{
  /** Called with the new value when the user changes it. */
  'valueChange': [value: number]
  /** Same as `valueChange`, so `v-model:value` works. */
  'update:value': [value: number]
}>()

const internal = shallowRef(props.defaultValue)
const value = computed(() => clamp(props.value ?? internal.value, props.min, props.max))
const dragging = shallowRef(false)
const labelId = useId()

const surfaceRef = useTemplateRef<SVGPathElement>('surface')
const bodyRef = useTemplateRef<SVGPathElement>('body')
const lipRef = useTemplateRef<SVGPathElement>('lip')
const svgRef = useTemplateRef<SVGSVGElement>('svg')
const bubbleNodes: (SVGCircleElement | null)[] = []

const fraction = computed(() => (props.max - props.min > 0 ? (value.value - props.min) / (props.max - props.min) : 0) || 0)

// The three paths are rewritten by the simulation, so they are never bound
// with `:d` (a re-render would write the bound value back). This directive
// gives them their first shape once: on the server as an attribute, on the
// client when the element is created.
const vInitialPath = {
  mounted(el: Element, binding: { value: string }): void {
    el.setAttribute('d', binding.value)
  },
  getSSRProps(binding: { value: string }): { d: string } {
    return { d: binding.value }
  },
}

const initialY = levelToY(fraction.value)
const initialSurface = surfacePath(initialY, FLAT)
const initialBody = bodyPath(initialY, FLAT)
const initialLip = lipPath(initialY, FLAT)

interface Sim {
  heights: Float64Array
  speeds: Float64Array
  accels: Float64Array
  level: number
  levelSpeed: number
  target: number
  bubbles: Bubble[]
  raf: number
  last: number
  carry: number
  // Pointer, while held: where it is, in drawing units, and its sideways speed.
  held: boolean
  pointerId: number
  px: number
  py: number
  pvx: number
  lastPx: number
  lastT: number
  reduceMotion: boolean
  seed: number
}

const s: Sim = {
  heights: new Float64Array(COLUMNS),
  speeds: new Float64Array(COLUMNS),
  accels: new Float64Array(COLUMNS),
  level: fraction.value,
  levelSpeed: 0,
  target: fraction.value,
  bubbles: [],
  raf: 0,
  last: 0,
  carry: 0,
  held: false,
  pointerId: -1,
  px: 0,
  py: 0,
  pvx: 0,
  lastPx: 0,
  lastT: 0,
  reduceMotion: false,
  seed: 1,
}

// The value as the handlers last saw it: a drag can commit several times
// before the parent has handed the new value back.
let latestValue = value.value
watch(value, (next) => {
  latestValue = next
}, { flush: 'sync' })

function commit(next: number): void {
  const { min: lo, max: hi, step: inc } = props
  const snapped = clamp(Number((Math.round((next - lo) / inc) * inc + lo).toFixed(10)), lo, hi)
  if (snapped === latestValue)
    return
  // A light tick each time the level crosses a quarter.
  const quarter = (hi - lo) / 4
  if (Math.floor((snapped - lo) / quarter) !== Math.floor((latestValue - lo) / quarter))
    haptic()
  latestValue = snapped
  if (props.value === undefined)
    internal.value = snapped
  emit('valueChange', snapped)
  emit('update:value', snapped)
}

function random(): number {
  // Deterministic, so bubbles never depend on Math.random during render.
  s.seed = (s.seed * 16_807) % 2_147_483_647
  return s.seed / 2_147_483_647
}

function draw(): void {
  const y = levelToY(s.level)
  surfaceRef.value?.setAttribute('d', surfacePath(y, s.heights))
  bodyRef.value?.setAttribute('d', bodyPath(y, s.heights))
  lipRef.value?.setAttribute('d', lipPath(y, s.heights))
  for (let i = 0; i < MAX_BUBBLES; i++) {
    const el = bubbleNodes[i]
    const b = s.bubbles[i]
    if (!el)
      continue
    if (b) {
      const wobble = Math.sin(b.phase) * 1.6
      el.setAttribute('cx', f(b.x + wobble))
      el.setAttribute('cy', f(b.y))
      el.setAttribute('r', f(b.r))
      el.style.opacity = '1'
    }
    else {
      el.style.opacity = '0'
    }
  }
}

// The level rides a spring towards its target. When it rises fast, the
// pour drags bubbles in from the floor.
function stepLevel(): void {
  const force = (s.target - s.level) * LEVEL_STIFFNESS - s.levelSpeed * LEVEL_DAMPING
  s.levelSpeed += force * STEP
  s.level += s.levelSpeed * STEP
  if (s.levelSpeed > 0.5 && s.bubbles.length < MAX_BUBBLES && random() < s.levelSpeed * 0.05) {
    s.bubbles.push({
      x: LEFT + 10 + random() * (RIGHT - LEFT - 20),
      y: FLOOR_Y + 2,
      r: 1.2 + random() * 2,
      speed: 40 + random() * 50,
      phase: random() * Math.PI * 2,
    })
  }
}

// One step of the wave: each column accelerates towards its neighbours'
// average and back to rest, then the volume is re-levelled so the waves
// only move liquid around.
function stepWaves(): number {
  const { heights: h, speeds: v, accels: a } = s
  const levelY = levelToY(s.level)
  let mean = 0
  for (let i = 0; i < COLUMNS; i++) {
    const l = i === 0 ? 0 : i - 1
    const r = i === COLUMNS - 1 ? i : i + 1
    let accel
      = SPREAD * (h[l] + h[r] - 2 * h[i])
        + VISCOSITY * (v[l] + v[r] - 2 * v[i])
        - TENSION * h[i]
        - DAMPING * v[i]
    if (s.held) {
      const reach = (COLUMN_X[i] - s.px) / ((RIGHT - LEFT) / COLUMNS)
      const weight = Math.exp(-(reach * reach) / (GRAB_REACH * GRAB_REACH))
      const pull = clamp(s.py - (levelY + h[i]), -GRAB_MAX, GRAB_MAX)
      accel += GRAB * pull * weight * 0.05
      accel -= STIR * s.pvx * ((i - (COLUMNS - 1) / 2) / COLUMNS) * 60
    }
    a[i] = accel
  }
  for (let i = 0; i < COLUMNS; i++) {
    v[i] += a[i] * STEP
    h[i] = clamp(h[i] + v[i] * STEP, -MAX_WAVE, MAX_WAVE)
    mean += h[i]
  }
  mean /= COLUMNS
  let energy = 0
  for (let i = 0; i < COLUMNS; i++) {
    h[i] -= mean
    energy += Math.abs(h[i]) + Math.abs(v[i]) * STEP
  }
  return energy / COLUMNS
}

// Bubbles rise with a wobble and pop at the surface, leaving a ripple.
function stepBubbles(): void {
  const levelY = levelToY(s.level)
  for (let i = s.bubbles.length - 1; i >= 0; i--) {
    const b = s.bubbles[i]
    b.y -= b.speed * STEP
    b.phase += STEP * 9
    if (b.y <= levelY + heightAt(s.heights, b.x) + 1) {
      const col = Math.round(((b.x - LEFT) / (RIGHT - LEFT)) * (COLUMNS - 1))
      s.speeds[clamp(col, 0, COLUMNS - 1)] -= 30 * b.r
      s.bubbles.splice(i, 1)
    }
  }
}

function tick(now: number): void {
  s.raf = 0
  const elapsed = s.last ? Math.min((now - s.last) / 1000, 0.05) : STEP
  s.last = now
  s.carry += elapsed
  let energy = 0
  while (s.carry >= STEP) {
    stepLevel()
    energy = stepWaves()
    stepBubbles()
    s.carry -= STEP
  }
  // The sideways speed fades when the pointer stops moving.
  s.pvx *= 0.85
  draw()
  const settled
    = !s.held
      && energy < REST_EPSILON
      && Math.abs(s.target - s.level) < 0.0005
      && Math.abs(s.levelSpeed) < 0.001
      && s.bubbles.length === 0
  if (settled) {
    s.level = s.target
    s.heights.fill(0)
    s.speeds.fill(0)
    s.last = 0
    draw()
    return
  }
  s.raf = requestAnimationFrame(tick)
}

function wake(): void {
  if (s.reduceMotion) {
    s.level = s.target
    s.levelSpeed = 0
    s.heights.fill(0)
    s.speeds.fill(0)
    s.bubbles.length = 0
    draw()
    return
  }
  if (!s.raf)
    s.raf = requestAnimationFrame(tick)
}

let cleanup: (() => void) | undefined

onMounted(() => {
  const query = window.matchMedia('(prefers-reduced-motion: reduce)')
  s.reduceMotion = query.matches
  const onChange = (): void => {
    s.reduceMotion = query.matches
  }
  query.addEventListener('change', onChange)
  // Pause while the tab is hidden; the loop picks up again on return.
  const onVisibility = (): void => {
    if (document.hidden && s.raf) {
      cancelAnimationFrame(s.raf)
      s.raf = 0
      s.last = 0
    }
    else if (!document.hidden) {
      wake()
    }
  }
  document.addEventListener('visibilitychange', onVisibility)
  cleanup = () => {
    query.removeEventListener('change', onChange)
    document.removeEventListener('visibilitychange', onVisibility)
    cancelAnimationFrame(s.raf)
    s.raf = 0
  }
})

onBeforeUnmount(() => cleanup?.())

// A value set from outside (a controlled prop, or a keypress) moves the
// target; the liquid follows on its own.
watch(fraction, (next) => {
  if (s.held)
    return
  if (Math.abs(s.target - next) > 1e-6) {
    s.target = next
    wake()
  }
}, { flush: 'post' })

function localPoint(event: PointerEvent): { x: number, y: number } {
  const rect = svgRef.value?.getBoundingClientRect()
  if (!rect)
    return { x: 0, y: 0 }
  return {
    x: ((event.clientX - rect.left) / rect.width) * WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
  }
}

function follow(event: PointerEvent): void {
  const point = localPoint(event)
  const now = event.timeStamp
  if (s.lastT && now > s.lastT) {
    const vx = ((point.x - s.lastPx) / (now - s.lastT)) * 1000
    s.pvx = s.pvx * 0.6 + clamp(vx, -900, 900) * 0.4
  }
  s.lastPx = point.x
  s.lastT = now
  s.px = clamp(point.x, LEFT, RIGHT)
  s.py = clamp(point.y, FULL_Y, EMPTY_Y)
  const raw = clamp((EMPTY_Y - point.y) / (EMPTY_Y - FULL_Y), 0, 1)
  s.target = raw
  commit(props.min + raw * (props.max - props.min))
  wake()
}

function handlePointerDown(event: PointerEvent): void {
  if (event.pointerType === 'mouse' && event.button !== 0)
    return
  // A second finger mid-drag is ignored rather than jumping the level.
  if (s.held)
    return
  event.preventDefault()
  const target = event.currentTarget as SVGSVGElement
  // Focus without scrolling, so the keyboard picks up where the hand left.
  target.parentElement?.focus({ preventScroll: true })
  target.setPointerCapture(event.pointerId)
  s.held = true
  s.pointerId = event.pointerId
  s.lastT = 0
  s.pvx = 0
  dragging.value = true
  follow(event)
}

function handlePointerMove(event: PointerEvent): void {
  if (s.held && s.pointerId === event.pointerId)
    follow(event)
}

function handlePointerUp(event: PointerEvent): void {
  if (!s.held || s.pointerId !== event.pointerId)
    return
  s.held = false
  dragging.value = false
  // Settle on the step the readout shows.
  const { min: lo, max: hi } = props
  s.target = hi - lo > 0 ? (latestValue - lo) / (hi - lo) : 0
  wake()
}

function handleKeyDown(event: KeyboardEvent): void {
  const { min: lo, max: hi, step: inc } = props
  const current = value.value
  const big = Math.max(inc, (hi - lo) / 10)
  const moves: Record<string, number> = {
    ArrowUp: current + inc,
    ArrowRight: current + inc,
    ArrowDown: current - inc,
    ArrowLeft: current - inc,
    PageUp: current + big,
    PageDown: current - big,
    Home: lo,
    End: hi,
  }
  const next = Object.hasOwn(moves, event.key) ? moves[event.key] : null
  if (next === null)
    return
  event.preventDefault()
  commit(next)
  // A drop in the middle, so the key gets a ripple too.
  if (!s.reduceMotion) {
    s.speeds[Math.floor(COLUMNS / 2)] += next > current ? -90 : 90
    wake()
  }
}

const ticks = [0, 0.25, 0.5, 0.75, 1]
</script>

<template>
  <!-- eslint-disable-next-line vue-a11y/interactive-supports-focus -->
  <div
    :aria-labelledby="labelId"
    aria-orientation="vertical"
    :aria-valuemax="max"
    :aria-valuemin="min"
    :aria-valuenow="value"
    :aria-valuetext="`${formatValue(value)} ${unit}`.trim()"
    :class="cn(
      'relative select-none overflow-hidden rounded-3xl border border-zinc-200 bg-white text-zinc-900 outline-none focus-visible:outline-2 focus-visible:outline-zinc-500 focus-visible:outline-offset-2 dark:focus-visible:outline-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
      props.class,
    )"
    role="slider"
    :style="{ width: `${WIDTH}px`, height: `${HEIGHT}px` }"
    tabindex="0"
    @keydown="handleKeyDown"
  >
    <div class="pointer-events-none absolute inset-x-0 top-0 p-6">
      <p :id="labelId" class="text-sm text-zinc-500 dark:text-zinc-400">
        {{ label }}
      </p>
      <p class="mt-0.5 font-medium text-2xl tabular-nums tracking-tight">
        {{ formatValue(value) }}<span class="ml-1 text-base text-zinc-500 dark:text-zinc-400">{{ unit }}</span>
      </p>
    </div>

    <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
    <svg
      ref="svg"
      aria-hidden="true"
      :class="cn('absolute inset-0 touch-none', dragging ? 'cursor-grabbing' : 'cursor-grab')"
      :height="HEIGHT"
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      :width="WIDTH"
      @lostpointercapture="handlePointerUp"
      @pointercancel="handlePointerUp"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
    >
      <defs>
        <clipPath :id="`${labelId}-glass`">
          <path :d="`M${LEFT} ${RIM_Y} L${RIGHT} ${RIM_Y} L${RIGHT} ${FLOOR_Y} A${RADIUS} ${RY} 0 0 1 ${LEFT} ${FLOOR_Y} Z`" />
        </clipPath>
      </defs>

      <!-- The back of the glass. -->
      <path
        class="fill-zinc-50 dark:fill-zinc-900/60"
        :d="`M${LEFT} ${RIM_Y} A${RADIUS} ${RY} 0 0 1 ${RIGHT} ${RIM_Y} L${RIGHT} ${FLOOR_Y} A${RADIUS} ${RY} 0 0 1 ${LEFT} ${FLOOR_Y} Z`"
      />
      <path
        class="fill-none stroke-zinc-200 dark:stroke-zinc-800"
        :d="`M${LEFT} ${FLOOR_Y} A${RADIUS} ${RY} 0 0 1 ${RIGHT} ${FLOOR_Y}`"
        stroke-width="1"
      />

      <g :clip-path="`url(#${labelId}-glass)`">
        <path ref="body" v-initial-path="initialBody" class="fill-sky-500" />
        <!--
          A fixed pool of circles, reused by index. Their cx, cy, r and opacity are
          written by the simulation, so they are static here (cx is CX, cy is FLOOR_Y).
        -->
        <circle
          v-for="i in MAX_BUBBLES"
          :key="i"
          :ref="(el) => { bubbleNodes[i - 1] = el as SVGCircleElement | null }"
          class="fill-white/25 stroke-white/70"
          cx="140"
          cy="312"
          r="1"
          stroke-width="0.75"
          style="opacity: 0"
        />
        <path ref="surface" v-initial-path="initialSurface" class="fill-sky-300 dark:fill-sky-400" />
        <path
          ref="lip"
          v-initial-path="initialLip"
          class="fill-none stroke-white/60"
          stroke-linecap="round"
          stroke-width="1"
        />
      </g>

      <!-- Graduations, printed on the front of the glass. -->
      <g v-for="t in ticks" :key="t">
        <line
          class="stroke-zinc-900/25 dark:stroke-white/30"
          stroke-width="1"
          :x1="RIGHT - 14"
          :x2="RIGHT - 4"
          :y1="Math.round(levelToY(t) + RY * 0.55)"
          :y2="Math.round(levelToY(t) + RY * 0.55)"
        />
        <text
          class="fill-zinc-500 text-[10px] tabular-nums dark:fill-zinc-400"
          dominant-baseline="middle"
          :x="RIGHT + 8"
          :y="Math.round(levelToY(t) + RY * 0.55)"
        >{{ formatValue(min + t * (max - min)) }}</text>
      </g>

      <!-- The glass itself: rim, walls and the front of the floor. -->
      <ellipse
        class="fill-none stroke-zinc-300 dark:stroke-zinc-700"
        :cx="CX"
        :cy="RIM_Y"
        :rx="RADIUS"
        :ry="RY"
        stroke-width="1.5"
      />
      <path
        class="fill-none stroke-zinc-300 dark:stroke-zinc-700"
        :d="`M${LEFT} ${RIM_Y} L${LEFT} ${FLOOR_Y} A${RADIUS} ${RY} 0 0 0 ${RIGHT} ${FLOOR_Y} L${RIGHT} ${RIM_Y}`"
        stroke-width="1.5"
      />
      <!-- A strip of reflection down the left wall. -->
      <line
        class="stroke-white/50 dark:stroke-white/10"
        stroke-linecap="round"
        stroke-width="3"
        :x1="LEFT + 9"
        :x2="LEFT + 9"
        :y1="RIM_Y + 22"
        :y2="FLOOR_Y - 14"
      />
    </svg>
  </div>
</template>
