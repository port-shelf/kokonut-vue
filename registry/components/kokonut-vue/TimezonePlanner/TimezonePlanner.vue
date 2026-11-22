<!--
  Time Zone Planner: find a meeting time across time zones. Turn the meeting round a 24-hour dial where each ring is someone's day.
  Ported from Kokonut UI's timezone-planner (https://kokonutui.com/docs/inputs/timezone-planner, MIT).
-->
<script setup lang="ts">
import type { AnimationPlaybackControls } from 'motion-v'
import type { HTMLAttributes } from 'vue'
import type { Day, Grab, PlannerPerson, PlannerSlot, Status } from './planner'
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_PEOPLE } from './defaults'
import DialRings from './DialRings.vue'
import PersonRow from './PersonRow.vue'
import {
  bestStart,
  buildDay,
  C,
  clamp,
  clock,
  COAST,
  DAY,
  EDGE_REACH,
  GLIDE,
  HOURS,
  LABEL_R,
  MAX_DURATION,
  MIN_DURATION,
  mod,
  NON_WORD,
  pad,
  polar,
  R_IN,
  R_OUT,
  RING_GAP,
  ringBounds,
  segmentsFor,
  SIZE,
  slice,
  snap,
  statusFor,
  STEP,
  TAU,
  turn,
  WEDGE_IN,
  WEDGE_OUT,
  WEEKDAYS,
} from './planner'
import RollingText from './RollingText.vue'
import StepButton from './StepButton.vue'

export interface TimezonePlannerProps {
  /** The first person is "you": the dial runs on their clock. */
  people?: PlannerPerson[]
  /** The day to plan. Defaults to today. */
  date?: Date
  /** Start of the meeting in minutes after midnight, on the first person's clock. */
  defaultStart?: number
  /** Length of the meeting in minutes. */
  defaultDuration?: number
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<TimezonePlannerProps>(), {
  people: () => DEFAULT_PEOPLE,
  date: undefined,
  defaultStart: 16 * 60,
  defaultDuration: 60,
})

const emit = defineEmits<{
  /** Called when the slot settles: after a drag, a key press or Best time. */
  change: [slot: PlannerSlot]
}>()

const reduceMotion = useReducedMotion()
const clipId = `tz${useId().replace(NON_WORD, '')}`
const day = shallowRef<Day | null>(null)
const slot = ref({
  start: props.defaultStart,
  duration: props.defaultDuration,
})
const hover = ref<number | null>(null)
const focus = ref<number | null>(null)
const dragging = ref(false)
const keyed = ref(false)

// The start runs on unbounded: a wedge dragged past midnight keeps going.
const start = useMotionValue(props.defaultStart)
const duration = useMotionValue(props.defaultDuration)
const svgRef = useTemplateRef<SVGSVGElement>('svg')
const clipPathRef = useTemplateRef<SVGPathElement>('clip')
const wedgeRef = useTemplateRef<SVGPathElement>('wedge')
const knobStartRef = useTemplateRef<SVGCircleElement>('knobStart')
const knobEndRef = useTemplateRef<SVGCircleElement>('knobEnd')
let grabbed: Grab | null = null
let last = 0
let glide: AnimationPlaybackControls | null = null

// Offsets depend on the day (DST) and "now" on the clock, so both wait for
// the browser rather than differ between server and client.
function rebuild(): void {
  const now = new Date()
  day.value = buildDay(
    props.people,
    props.date === undefined ? now : new Date(props.date.getTime()),
    now,
  )
}
// Keyed on the zones, so a new array with the same people doesn't rebuild.
const zonesKey = computed(() => props.people.map(person => person.timeZone).join('|'))
const dateKey = computed(() => props.date?.getTime())
onMounted(rebuild)
watch([zonesKey, dateKey], rebuild)

const segments = computed(() => {
  const current = day.value
  return current ? props.people.map((person, i) => segmentsFor(person, current.shifts[i]!)) : []
})

// The wedge and its knobs follow the motion values. They are written straight
// to the elements (like the motion values upstream), so a re-render never puts
// an old position back.
function paint(): void {
  const s = start.get()
  const d = duration.get()
  const wedge = slice(WEDGE_IN, WEDGE_OUT, s, s + d)
  clipPathRef.value?.setAttribute('d', wedge)
  wedgeRef.value?.setAttribute('d', wedge)
  const [sx, sy] = polar(WEDGE_OUT, s)
  const [ex, ey] = polar(WEDGE_OUT, s + d)
  knobStartRef.value?.setAttribute('cx', String(sx))
  knobStartRef.value?.setAttribute('cy', String(sy))
  knobEndRef.value?.setAttribute('cx', String(ex))
  knobEndRef.value?.setAttribute('cy', String(ey))
}
onMounted(paint)

// Runs every frame of a drag or glide: only re-render when the readout moves.
function sync(): void {
  const nextStart = mod(snap(start.get()), DAY)
  const nextDuration = duration.get()
  if (slot.value.start !== nextStart || slot.value.duration !== nextDuration) {
    slot.value = { start: nextStart, duration: nextDuration }
  }
}

onBeforeUnmount(() => glide?.stop())
useMotionValueEvent(start, 'change', () => {
  paint()
  sync()
})
useMotionValueEvent(duration, 'change', () => {
  paint()
  sync()
})

function commit(s: number, d: number): void {
  const current = day.value
  if (!current) {
    return
  }
  const from = mod(s, DAY)
  emit('change', {
    start: new Date(current.midnight + from * 60_000),
    end: new Date(current.midnight + (from + d) * 60_000),
    available: props.people
      .filter((person, i) => statusFor(person, current.shifts[i]!, from, d) === 'working')
      .map(person => person.id),
  })
}

/** Springs the wedge to a time, the short way round, carrying any fling. */
function glideTo(target: number, velocity = 0): void {
  glide?.stop()
  const from = start.get()
  const to = from + turn(from, snap(target))
  glide = animate(
    start,
    to,
    reduceMotion.value ? { duration: 0 } : { ...GLIDE, velocity },
  )
  commit(to, duration.get())
}

/** Pointer position as minutes on the dial and distance from its middle. */
function pointAt(clientX: number, clientY: number): { minutes: number, r: number } {
  const rect = svgRef.value?.getBoundingClientRect()
  if (!rect) {
    return { minutes: 0, r: 0 }
  }
  const scale = SIZE / rect.width
  const dx = (clientX - rect.left) * scale - C
  const dy = (clientY - rect.top) * scale - C
  const angle = Math.atan2(dx, -dy)
  return { minutes: mod((angle / TAU) * DAY, DAY), r: Math.hypot(dx, dy) }
}

function grabFor(minutes: number, r: number): Grab | null {
  const s = start.get()
  const d = duration.get()
  // The edges reach a little outside the wedge and only a little way in,
  // so a short meeting still has a middle to grab.
  const reach = (EDGE_REACH / Math.max(r, R_IN)) * (DAY / TAU)
  const inside = Math.min(reach / 2, d / 4)
  const fromStart = turn(s, minutes)
  const fromEnd = turn(s + d, minutes)
  if (fromStart >= -reach && fromStart <= inside) {
    return { mode: 'start', end: s + d }
  }
  if (fromEnd >= -inside && fromEnd <= reach) {
    return { mode: 'end' }
  }
  const into = mod(minutes - s, DAY)
  return into < d ? { mode: 'move', offset: into } : null
}

function ringAt(r: number): number | null {
  for (let i = 0; i < props.people.length; i++) {
    const { outer, inner } = ringBounds(i, props.people.length)
    if (r <= outer + RING_GAP / 2 && r >= inner - RING_GAP / 2) {
      return i
    }
  }
  return null
}

function onPointerDown(event: PointerEvent): void {
  if (!day.value || grabbed || event.button !== 0) {
    return
  }
  const { minutes, r } = pointAt(event.clientX, event.clientY)
  // The middle holds the readout, and past the labels is outside the dial.
  if (r < WEDGE_IN - 4 || r > LABEL_R + 8) {
    return
  }
  const svg = event.currentTarget as SVGSVGElement
  svg.setPointerCapture(event.pointerId)
  last = minutes
  const grab = grabFor(minutes, r)
  if (grab) {
    glide?.stop()
    grabbed = grab
  }
  else {
    // A press anywhere else brings the meeting there, then keeps
    // following the pointer if it drags on.
    const d = duration.get()
    glideTo(minutes - d / 2)
    grabbed = { mode: 'move', offset: d / 2 }
  }
  dragging.value = true
  hover.value = null
}

function dragTo(minutes: number, grab: Grab): void {
  // Unwrap the pointer so crossing midnight keeps the same direction.
  const pointer = last + turn(last, minutes)
  last = pointer
  if (grab.mode === 'move') {
    start.set(pointer - grab.offset)
    return
  }
  if (grab.mode === 'end') {
    const span = mod(pointer - start.get(), DAY)
    // Dragged back past the start, the meeting stays at its shortest.
    const d = span > (MAX_DURATION + DAY) / 2 ? MIN_DURATION : span
    duration.set(clamp(snap(d), MIN_DURATION, MAX_DURATION))
    return
  }
  const span = mod(grab.end - pointer, DAY)
  const d = clamp(
    snap(span > (MAX_DURATION + DAY) / 2 ? MIN_DURATION : span),
    MIN_DURATION,
    MAX_DURATION,
  )
  start.set(grab.end - d)
  duration.set(d)
}

function onPointerMove(event: PointerEvent): void {
  const { minutes, r } = pointAt(event.clientX, event.clientY)
  const grab = grabbed
  if (grab) {
    glide?.stop()
    dragTo(minutes, grab)
    return
  }
  if (event.pointerType !== 'mouse') {
    return
  }
  const onDial = r >= WEDGE_IN - 4 && r <= WEDGE_OUT + 4
  hover.value = onDial ? minutes : null
  focus.value = onDial ? ringAt(r) : null
}

function onPointerUp(): void {
  const grab = grabbed
  if (!grab) {
    return
  }
  grabbed = null
  dragging.value = false
  if (grab.mode !== 'move') {
    commit(start.get(), duration.get())
    return
  }
  // A fling coasts on a little, then settles on the quarter hour.
  const velocity = start.getVelocity()
  const coast = clamp(velocity * COAST, -120, 120)
  glideTo(start.get() + coast, velocity)
}

function onPointerLeave(): void {
  hover.value = null
  focus.value = null
}

function resize(by: number): void {
  const d = clamp(duration.get() + by, MIN_DURATION, MAX_DURATION)
  duration.set(d)
  commit(snap(start.get()), d)
}

function onKeyDown(event: KeyboardEvent): void {
  const s = snap(start.get())
  const d = duration.get()
  const step = event.shiftKey ? 60 : STEP
  const moves: Record<string, number> = {
    ArrowLeft: s - step,
    ArrowDown: s - step,
    ArrowRight: s + step,
    ArrowUp: s + step,
    PageDown: s - 60,
    PageUp: s + 60,
  }
  if (event.key === '-' || event.key === '+' || event.key === '=') {
    event.preventDefault()
    resize(event.key === '-' ? -STEP : STEP)
    return
  }
  if (!(event.key in moves)) {
    return
  }
  event.preventDefault()
  // Keys move instantly: they repeat too often to animate.
  glide?.stop()
  const target = moves[event.key]!
  start.set(target)
  commit(target, d)
}

function onFocus(event: FocusEvent): void {
  keyed.value = (event.currentTarget as HTMLElement).matches(':focus-visible')
}

const statuses = computed<Status[]>(() => {
  const current = day.value
  return current
    ? props.people.map((person, i) =>
        statusFor(person, current.shifts[i]!, slot.value.start, slot.value.duration),
      )
    : []
})
const available = computed(() => statuses.value.filter(s => s === 'working').length)
const everyone = computed(() => day.value !== null && available.value === props.people.length)
const best = computed(() =>
  day.value ? bestStart(props.people, day.value.shifts, slot.value.duration) : null,
)
const atBest = computed(() => best.value === slot.value.start)
const end = computed(() => slot.value.start + slot.value.duration)
const lengthLabel = computed(() => {
  const { duration: total } = slot.value
  const hours = total / 60
  return total % 60
    ? `${hours >= 1 ? `${Math.floor(hours)} h ` : ''}${total % 60} min`
    : `${hours} h`
})
const you = computed(() => props.people[0])

function localRange(i: number): string {
  const shift = day.value?.shifts[i] ?? 0
  const local = slot.value.start + shift
  const dayShift = Math.floor(local / DAY)
  const prefix
    = dayShift !== 0 && day.value
      ? `${WEEKDAYS[mod(day.value.weekday + dayShift, 7)]} `
      : ''
  return `${prefix}${clock(local)}–${clock(local + slot.value.duration)}`
}

/** Hour ticks round the rim, with a label every three hours in place of its tick. */
const hourMarks = HOURS.map((hour) => {
  if (hour % 3 === 0) {
    const [x, y] = polar(LABEL_R - 6, hour * 60)
    return { hour, label: pad(hour), x, y, x0: 0, y0: 0, x1: 0, y1: 0 }
  }
  const [x0, y0] = polar(R_OUT + 11, hour * 60)
  const [x1, y1] = polar(R_OUT + 15, hour * 60)
  return { hour, label: null, x: 0, y: 0, x0, y0, x1, y1 }
})

const nowHand = computed(() => {
  const minutes = day.value?.now
  if (minutes === null || minutes === undefined) {
    return null
  }
  const [x0, y0] = polar(WEDGE_IN - 2, minutes)
  const [x1, y1] = polar(R_OUT + 14, minutes)
  return { x0, y0, x1, y1 }
})

const hoverHand = computed(() => {
  if (hover.value === null || dragging.value) {
    return null
  }
  const [x0, y0] = polar(WEDGE_IN, hover.value)
  const [x1, y1] = polar(WEDGE_OUT, hover.value)
  return { x0, y0, x1, y1 }
})
</script>

<template>
  <div
    :class="cn(
      '@container w-full max-w-2xl select-none rounded-2xl bg-white @md:p-5 p-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-black/5 dark:bg-zinc-900 dark:ring-white/10',
      props.class,
    )"
  >
    <header class="flex items-center gap-3">
      <div class="min-w-0">
        <h2 class="font-medium text-sm text-zinc-900 dark:text-zinc-100">
          Find a time
        </h2>
        <p class="text-xs text-zinc-500 dark:text-zinc-400">
          {{ day ? day.label : ' ' }} · {{ people.length }} people
        </p>
      </div>
      <button
        class="ml-auto h-8 rounded-lg px-3 font-medium text-sm text-zinc-700 ring-1 ring-black/10 transition-colors duration-150 ease-out hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-emerald-600 dark:focus-visible:ring-emerald-500/60 disabled:cursor-default disabled:text-zinc-400 disabled:hover:bg-transparent dark:text-zinc-200 dark:ring-white/15 dark:disabled:text-zinc-500 dark:hover:bg-white/5 dark:hover:text-white dark:disabled:hover:bg-transparent"
        :disabled="best === null || atBest"
        type="button"
        @click="best !== null && glideTo(best)"
      >
        {{ atBest ? 'Best time' : 'Find best time' }}
      </button>
    </header>

    <div class="mt-4 grid @lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] grid-cols-1 items-center @lg:gap-6 gap-4">
      <div class="relative mx-auto aspect-square w-full max-w-[19rem]">
        <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
        <svg
          ref="svg"
          aria-hidden="true"
          :class="cn(
            'size-full touch-none overflow-visible',
            dragging ? 'cursor-grabbing' : 'cursor-grab',
          )"
          :viewBox="`0 0 ${SIZE} ${SIZE}`"
          @pointercancel="onPointerUp"
          @pointerdown="onPointerDown"
          @pointerleave="onPointerLeave"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
        >
          <defs>
            <clipPath :id="clipId">
              <path ref="clip" />
            </clipPath>
          </defs>

          <g>
            <template v-for="mark in hourMarks" :key="mark.hour">
              <text
                v-if="mark.label !== null"
                class="fill-zinc-500 font-medium text-[9.5px] tabular-nums dark:fill-zinc-400"
                dominant-baseline="central"
                text-anchor="middle"
                :x="mark.x"
                :y="mark.y"
              >{{ mark.label }}</text>
              <line
                v-else
                class="stroke-zinc-300 dark:stroke-zinc-700"
                :stroke-width="1"
                :x1="mark.x0"
                :x2="mark.x1"
                :y1="mark.y0"
                :y2="mark.y1"
              />
            </template>
          </g>
          <DialRings
            v-if="day"
            :clip-id="clipId"
            :day="day"
            :focus="focus"
            :people="people"
            :segments="segments"
          />

          <g v-if="nowHand" class="pointer-events-none">
            <line
              class="stroke-orange-500"
              stroke-linecap="round"
              :stroke-width="1.5"
              :x1="nowHand.x0"
              :x2="nowHand.x1"
              :y1="nowHand.y0"
              :y2="nowHand.y1"
            />
            <circle class="fill-orange-500" :cx="nowHand.x1" :cy="nowHand.y1" :r="2.5" />
          </g>
          <line
            v-if="hoverHand"
            class="pointer-events-none stroke-zinc-900/30 dark:stroke-white/35"
            :stroke-width="1"
            :x1="hoverHand.x0"
            :x2="hoverHand.x1"
            :y1="hoverHand.y0"
            :y2="hoverHand.y1"
          />

          <g :class="cn(!day && 'opacity-0')">
            <path
              ref="wedge"
              :class="cn(
                'fill-zinc-900/[0.03] transition-[stroke] duration-200 dark:fill-white/[0.04]',
                everyone
                  ? 'stroke-emerald-600 dark:stroke-emerald-400'
                  : 'stroke-zinc-900 dark:stroke-white',
              )"
              stroke-linejoin="round"
              :stroke-width="keyed ? 2.75 : 1.5"
            />
            <circle
              ref="knobStart"
              class="fill-white stroke-zinc-900 dark:fill-zinc-900 dark:stroke-white"
              :r="4.5"
              :stroke-width="1.5"
            />
            <circle
              ref="knobEnd"
              class="fill-white stroke-zinc-900 dark:fill-zinc-900 dark:stroke-white"
              :r="4.5"
              :stroke-width="1.5"
            />
          </g>
        </svg>

        <!-- The readout, in the hole of the dial, is also the keyboard handle -->
        <div
          aria-label="Meeting time"
          :aria-valuemax="DAY - STEP"
          :aria-valuemin="0"
          :aria-valuenow="slot.start"
          :aria-valuetext="`${clock(slot.start)} to ${clock(end)} ${you?.city ?? ''} time, ${available} of ${people.length} in working hours`"
          class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center outline-hidden"
          role="slider"
          :tabindex="0"
          @blur="keyed = false"
          @focus="onFocus"
          @keydown="onKeyDown"
        >
          <span class="font-semibold text-[22px] text-zinc-900 leading-none tracking-tight dark:text-zinc-50">
            <RollingText :value="clock(slot.start)" />
          </span>
          <span class="mt-1 text-[11px] text-zinc-500 leading-none dark:text-zinc-400">to <RollingText :value="clock(end)" /></span>
          <span aria-hidden="true" class="mt-2 flex gap-1">
            <span
              v-for="(person, i) in people"
              :key="person.id"
              :class="cn(
                'size-1.5 rounded-full transition-colors duration-200',
                statuses[i] === 'working'
                  ? 'bg-emerald-500 dark:bg-emerald-400'
                  : 'bg-zinc-200 dark:bg-zinc-700',
              )"
            />
          </span>
        </div>
      </div>

      <ul class="flex flex-col">
        <PersonRow
          v-for="(person, i) in people"
          :key="person.id"
          :count="people.length"
          :dimmed="focus !== null && focus !== i"
          :index="i"
          :person="person"
          :range="day ? localRange(i) : ''"
          :shift-label="day?.shiftLabels[i] ?? ''"
          :status="statuses[i]"
          @highlight="focus = $event"
        />
      </ul>
    </div>

    <footer class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-black/5 border-t pt-3 text-xs dark:border-white/10">
      <span class="text-zinc-500 dark:text-zinc-400">{{ you?.city ?? 'Your' }} time</span>
      <div class="flex items-center rounded-lg ring-1 ring-black/10 dark:ring-white/15">
        <StepButton
          :disabled="slot.duration <= MIN_DURATION"
          label="Shorter"
          @click="resize(-STEP)"
        >
          −
        </StepButton>
        <span class="min-w-16 text-center text-zinc-700 tabular-nums dark:text-zinc-200">{{ lengthLabel }}</span>
        <StepButton
          :disabled="slot.duration >= MAX_DURATION"
          label="Longer"
          @click="resize(STEP)"
        >
          +
        </StepButton>
      </div>
      <span
        aria-live="polite"
        :class="cn(
          'ml-auto transition-colors duration-150',
          everyone
            ? 'text-emerald-700 dark:text-emerald-400'
            : 'text-zinc-500 dark:text-zinc-400',
        )"
      >
        <span class="font-medium text-zinc-900 tabular-nums dark:text-zinc-100">{{ day ? available : '–' }}</span> of {{ people.length }} in working hours
      </span>
    </footer>
  </div>
</template>
