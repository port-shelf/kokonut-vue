<!--
  Metric Card: a revenue KPI card. Scrub a day, drag a range, or pick a segment; the number rolls, the line morphs and the breakdown follows.
  Ported from Kokonut UI's metric-card (https://kokonutui.com/docs/cards/metric-card, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { MetricEvent, MetricPoint, Paths, Shape } from './metric'
import { computed, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Breakdown from './Breakdown.vue'
import { breakdown, buildPeriod, clamp, DEFAULT_DATA, DEFAULT_EVENTS, easeInOut, formatDay, formatShort, H, keyStep, MORPH_MS, readOf, SNAP_PX, spanOf, toArea, toPath, W, yOf } from './metric'
import RollingNumber from './RollingNumber.vue'

export type { MetricEvent, MetricPoint } from './metric'

export interface MetricCardProps {
  label?: string
  /** Names of the parts that add up to the metric. */
  segments?: string[]
  /** Daily values, oldest first. Needs twice the longest period, so each period has one to compare with. */
  data?: MetricPoint[]
  /** Days worth a note, such as a launch or a price change. Pinned on the chart. */
  events?: MetricEvent[]
  periods?: number[]
  defaultPeriod?: number
  format?: 'currency' | 'number'
  currency?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<MetricCardProps>(), {
  label: 'Revenue',
  segments: () => ['Plans', 'Usage', 'Services'],
  data: () => DEFAULT_DATA,
  events: () => DEFAULT_EVENTS,
  periods: () => [7, 30, 90],
  defaultPeriod: 30,
  format: 'currency',
  currency: 'USD',
})

const clipId = `${useId().replace(/:/g, '')}-lit`
const period = shallowRef(props.defaultPeriod)
const focus = shallowRef<number | null>(null)
// The day under the pointer or keyboard cursor.
const cursor = shallowRef<number | null>(null)
// A pinned range: where the drag began and where it is now.
const range = shallowRef<{ a: number, b: number } | null>(null)
let drag: number | null = null
const info = computed(() => buildPeriod(props.data, period.value, focus.value))

const currentRef = useTemplateRef<SVGPathElement>('currentRef')
const currentDimRef = useTemplateRef<SVGPathElement>('currentDimRef')
const areaRef = useTemplateRef<SVGPathElement>('areaRef')
const previousRef = useTemplateRef<SVGPathElement>('previousRef')
const chartRef = useTemplateRef<HTMLDivElement>('chartRef')
let shown: Shape = info.value.shape
let raf = 0

const money = computed(() =>
  new Intl.NumberFormat('en-US', {
    style: props.format === 'currency' ? 'currency' : 'decimal',
    currency: props.currency,
    maximumFractionDigits: 0,
  }),
)

// A new period or segment morphs the lines from where they are now.
watch(() => [info.value.shape, info.value.paths] as const, ([to, paths], _old, onCleanup) => {
  const from = shown
  cancelAnimationFrame(raf)
  const paint = (p: Paths): void => {
    currentRef.value?.setAttribute('d', p.current)
    currentDimRef.value?.setAttribute('d', p.current)
    areaRef.value?.setAttribute('d', toArea(p.current))
    previousRef.value?.setAttribute('d', p.previous)
  }
  const land = (): void => {
    shown = to
    paint(paths)
  }
  if (from === to || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    land()
    return
  }
  const start = performance.now()
  const frame = (now: number): void => {
    const t = easeInOut(Math.min(1, (now - start) / MORPH_MS))
    const mix = (a: number[], b: number[]): number[] => a.map((v, i) => v + (b[i] - v) * t)
    shown = {
      current: mix(from.current, to.current),
      previous: mix(from.previous, to.previous),
    }
    if (t < 1) {
      paint({
        current: toPath(shown.current),
        previous: toPath(shown.previous),
      })
      raf = requestAnimationFrame(frame)
    }
    else {
      land()
    }
  }
  raf = requestAnimationFrame(frame)
  onCleanup(() => cancelAnimationFrame(raf))
}, { flush: 'post' })

const last = computed(() => info.value.current.length - 1)

const pinned = computed(() =>
  props.events
    .map(e => ({
      ...e,
      at: info.value.current.findIndex(p => p.date === e.date),
    }))
    .filter(e => e.at >= 0),
)

function indexAt(clientX: number): number {
  const rect = chartRef.value?.getBoundingClientRect()
  if (!rect)
    return 0
  const t = clamp((clientX - rect.left) / rect.width, 0, 1)
  // Pinned days pull the cursor in, so their notes are easy to land on.
  const near = pinned.value.find(
    e => Math.abs((e.at / (last.value || 1) - t) * rect.width) < SNAP_PX,
  )
  return near ? near.at : Math.round(t * last.value)
}

function handlePointerDown(event: PointerEvent): void {
  if (event.pointerType === 'mouse' && event.button !== 0)
    return
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  const at = indexAt(event.clientX)
  drag = at
  range.value = null
  cursor.value = at
}

function handlePointerMove(event: PointerEvent): void {
  const at = indexAt(event.clientX)
  if (drag !== null) {
    // Dragging past the first day turns the read into a range.
    const anchor = drag
    range.value = range.value || at !== anchor ? { a: anchor, b: at } : null
    cursor.value = at
  }
  else if (event.pointerType === 'mouse' && !range.value) {
    // Mouse reads on hover; touch only while pressed.
    cursor.value = at
  }
}

function release(event: PointerEvent): void {
  drag = null
  if (event.pointerType !== 'mouse')
    cursor.value = null
}

function clearRead(): void {
  range.value = null
  cursor.value = null
}

function handleKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    clearRead()
    return
  }
  const move = keyStep(event.key, last.value)
  if (move === undefined)
    return
  event.preventDefault()
  const from = range.value ? range.value.b : (cursor.value ?? last.value)
  const to = clamp(from + move, 0, last.value)
  if (event.shiftKey)
    range.value = { a: range.value ? range.value.a : from, b: to }
  else
    range.value = null
  cursor.value = to
}

function choosePeriod(days: number): void {
  clearRead()
  period.value = days
}

function chooseSegment(index: number): void {
  focus.value = focus.value === index ? null : index
}

function onPointerLeave(): void {
  if (drag === null && !range.value)
    cursor.value = null
}

const read = computed(() => {
  const { span, ranged } = spanOf(range.value, cursor.value, last.value)
  return { span, ranged, ...readOf(info.value, span, ranged, period.value, props.events) }
})
const up = computed(() => read.value.delta >= 0)
const parts = computed(() => breakdown(info.value.current, read.value.span, props.segments.length))
const formatted = computed(() => money.value.format(read.value.value))
const valueText = computed(() => {
  const { ranged, day, event, caption } = read.value
  if (ranged)
    return `${caption}: ${formatted.value}`
  if (day)
    return `${formatDay(day.date)}: ${formatted.value}${event ? `, ${event.label}` : ''}`
  return `${formatted.value} in total`
})

const xOf = (i: number): number => (last.value ? (i / last.value) * W : W)
const pct = (i: number): number => (xOf(i) / W) * 100
// The lit part of the line: up to the read day, across the range, or all.
const litFrom = computed(() => read.value.ranged && read.value.span ? xOf(read.value.span.lo) : 0)
const litTo = computed(() => read.value.span ? xOf(read.value.span.hi) : W)
const endY = computed(() => info.value.now.length ? yOf(info.value.norm(info.value.now[last.value])) : 0)
const firstDay = computed(() => info.value.current[0])
const lastDay = computed(() => info.value.current.at(-1))
const periodIndex = computed(() => Math.max(0, props.periods.indexOf(period.value)))
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-md select-none rounded-3xl border border-zinc-200 bg-white p-5 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
      props.class,
    )"
  >
    <div class="flex items-center justify-between gap-4">
      <p class="truncate text-sm text-zinc-500 dark:text-zinc-400">
        {{ label }}<span v-if="focus !== null" class="text-zinc-900 dark:text-zinc-100">{{ ` · ${segments[focus]}` }}</span>
      </p>
      <div class="relative flex shrink-0 rounded-full bg-zinc-100 p-0.5 text-xs dark:bg-zinc-900">
        <!-- One pill slides between the periods. -->
        <span
          aria-hidden="true"
          class="absolute top-0.5 bottom-0.5 left-0.5 w-10 rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none dark:bg-zinc-700"
          :style="{ transform: `translateX(${periodIndex * 100}%)` }"
        />
        <button
          v-for="days in periods"
          :key="days"
          :aria-pressed="days === period"
          :class="cn(
            'relative w-10 rounded-full py-1 font-medium tabular-nums outline-none transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400',
            days === period
              ? 'text-zinc-900 dark:text-zinc-50'
              : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100',
          )"
          type="button"
          @click="choosePeriod(days)"
        >
          {{ days }}D
        </button>
      </div>
    </div>

    <p class="mt-3 font-semibold text-4xl tracking-tight">
      <span class="sr-only">{{ formatted }}</span>
      <RollingNumber :value="formatted" />
    </p>
    <div class="mt-1.5 flex min-h-5 items-center gap-2 text-sm tabular-nums">
      <span
        :class="cn(
          'shrink-0 font-medium',
          up
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-rose-600 dark:text-rose-400',
        )"
      >
        {{ up ? '▲' : '▼' }} {{ Math.abs(read.delta * 100).toFixed(1) }}%
      </span>
      <span aria-live="polite" class="truncate text-zinc-500 dark:text-zinc-400">
        {{ read.caption }}<span v-if="read.event" class="text-orange-600 dark:text-orange-400">{{ ` · ${read.event.label}` }}</span>
      </span>
      <button
        v-if="read.ranged"
        class="ml-auto shrink-0 rounded-full px-2 py-0.5 text-xs text-zinc-500 outline-none transition-colors duration-150 ease-out hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
        type="button"
        @click="clearRead"
      >
        Clear
      </button>
    </div>

    <div
      ref="chartRef"
      :aria-label="`${label} over the last ${period} days. Arrow keys read each day; hold Shift to select a range.`"
      :aria-valuemax="info.current.length"
      :aria-valuemin="1"
      :aria-valuenow="read.span ? read.span.hi + 1 : info.current.length"
      :aria-valuetext="valueText"
      class="relative mt-5 h-32 cursor-crosshair touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-4 dark:focus-visible:ring-offset-zinc-950"
      role="slider"
      tabindex="0"
      @blur="cursor = null"
      @keydown="handleKeyDown"
      @lostpointercapture="release"
      @pointercancel="release"
      @pointerdown="handlePointerDown"
      @pointerleave="onPointerLeave"
      @pointermove="handlePointerMove"
      @pointerup="release"
    >
      <svg
        aria-hidden="true"
        class="absolute inset-0 h-full w-full overflow-visible"
        preserveAspectRatio="none"
        :viewBox="`0 0 ${W} ${H}`"
      >
        <defs>
          <clipPath :id="clipId">
            <rect
              :height="H + 20"
              :width="Math.max(0, litTo - litFrom)"
              :x="litFrom"
              :y="-10"
            />
          </clipPath>
        </defs>
        <line
          class="stroke-zinc-200 dark:stroke-zinc-800"
          vector-effect="non-scaling-stroke"
          :x1="0"
          :x2="W"
          :y1="H - 0.5"
          :y2="H - 0.5"
        />
        <path
          ref="previousRef"
          class="fill-none stroke-zinc-300 dark:stroke-zinc-700"
          :d="info.paths.previous"
          stroke-dasharray="3 4"
          :stroke-width="1.25"
          vector-effect="non-scaling-stroke"
        />
        <!-- The area only fills the part being read. -->
        <path
          ref="areaRef"
          class="fill-zinc-900/[0.05] dark:fill-zinc-100/[0.06]"
          :clip-path="`url(#${clipId})`"
          :d="toArea(info.paths.current)"
        />
        <path
          ref="currentDimRef"
          class="fill-none stroke-zinc-900/25 dark:stroke-zinc-100/25"
          :d="info.paths.current"
          stroke-linecap="round"
          :stroke-width="2"
          vector-effect="non-scaling-stroke"
        />
        <path
          ref="currentRef"
          class="fill-none stroke-zinc-900 dark:stroke-zinc-100"
          :clip-path="`url(#${clipId})`"
          :d="info.paths.current"
          stroke-linecap="round"
          :stroke-width="2"
          vector-effect="non-scaling-stroke"
        />
      </svg>

      <div
        v-for="e in pinned"
        :key="e.date"
        aria-hidden="true"
        class="pointer-events-none absolute top-0 bottom-0 w-px -translate-x-1/2"
        :style="{ left: `${pct(e.at)}%` }"
      >
        <div class="absolute inset-y-0 left-0 border-orange-500/30 border-l border-dashed dark:border-orange-400/30" />
        <div class="absolute bottom-0 left-1/2 size-1.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-orange-500 ring-2 ring-white dark:bg-orange-400 dark:ring-zinc-950" />
      </div>

      <template v-if="read.ranged && read.span">
        <div
          v-for="i in [read.span.lo, read.span.hi]"
          :key="i"
          aria-hidden="true"
          class="pointer-events-none absolute top-0 bottom-0 w-px bg-zinc-300 dark:bg-zinc-700"
          :style="{ left: `${pct(i)}%` }"
        />
      </template>

      <template v-if="read.day && read.span">
        <div
          aria-hidden="true"
          class="pointer-events-none absolute top-0 bottom-0 w-px bg-zinc-200 dark:bg-zinc-800"
          :style="{ left: `${pct(read.span.lo)}%` }"
        />
        <div
          v-if="read.twin"
          aria-hidden="true"
          class="pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-zinc-300 bg-white dark:border-zinc-600 dark:bg-zinc-950"
          :style="{
            left: `${pct(read.span.lo)}%`,
            top: `${(yOf(info.norm(info.before[read.span.lo])) / H) * 100}%`,
          }"
        />
        <div
          aria-hidden="true"
          class="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-900 ring-4 ring-white dark:bg-zinc-100 dark:ring-zinc-950"
          :style="{
            left: `${pct(read.span.lo)}%`,
            top: `${(yOf(info.norm(info.now[read.span.lo])) / H) * 100}%`,
          }"
        />
      </template>

      <!-- Today, at rest. It rides the morph to the new end. -->
      <div
        aria-hidden="true"
        :class="cn(
          'pointer-events-none absolute right-0 size-2 translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-900 ring-4 ring-white transition-[top,opacity] duration-[420ms] ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none dark:bg-zinc-100 dark:ring-zinc-950',
          read.span ? 'opacity-0' : 'opacity-100',
        )"
        :style="{ top: `${(endY / H) * 100}%` }"
      />
    </div>

    <div class="mt-2 flex justify-between text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
      <span>{{ firstDay ? formatShort(firstDay.date) : '' }}</span>
      <span class="flex items-center gap-1.5">
        <span class="h-px w-3 border-zinc-300 border-t border-dashed dark:border-zinc-700" />
        Previous period
      </span>
      <span>{{ lastDay ? formatShort(lastDay.date) : '' }}</span>
    </div>

    <Breakdown
      :focus="focus"
      :format="(v: number) => money.format(v)"
      :label="label"
      :parts="parts"
      :segments="segments"
      @choose="chooseSegment"
    />
  </div>
</template>
