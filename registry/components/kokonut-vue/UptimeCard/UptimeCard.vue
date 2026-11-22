<!--
  Uptime Card: a status page card with 90 days per service that swell under the cursor, and a day you click opens its incident log.
  Ported from Kokonut UI's uptime-card (https://kokonutui.com/docs/cards/uptime-card, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { UptimeService } from './uptime'
import { CircleCheck, TriangleAlert, X } from '@lucide/vue'
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_SERVICES } from './defaults'
import { BAR_COLOR, barAt, clamp, DAY, describeDay, EASE, formatDay, incidentsOn, STATUS_TEXT, statusOf, swell, uptimeOf } from './uptime'

export interface UptimeCardProps {
  title?: string
  services?: UptimeService[]
  days?: number
  /** The last day shown, as YYYY-MM-DD. */
  endDate?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<UptimeCardProps>(), {
  title: 'System status',
  services: () => DEFAULT_SERVICES,
  days: 90,
  endDate: '2026-10-14',
})

const active = shallowRef<number | null>(null)
const pinned = shallowRef<number | null>(null)
// The log keeps showing the last pinned day while it collapses.
const lastPinned = shallowRef<number | null>(null)
watch(pinned, (p) => {
  if (p !== null)
    lastPinned.value = p
}, { flush: 'sync' })

const barsRef = useTemplateRef<HTMLDivElement>('bars')

interface Sim {
  weights: Float64Array
  target: Float64Array
  focus: number | null
  raf: number
  last: number
  reduceMotion: boolean
}
const sim: Sim = {
  weights: new Float64Array(props.days).fill(1),
  target: new Float64Array(props.days).fill(1),
  focus: null,
  raf: 0,
  last: 0,
  reduceMotion: false,
}

// The widths are written straight to the bars by the simulation, so they are
// never bound with `:style` (a re-render would write the bound value back).
// This directive gives each bar its first width once, on the server as an
// inline style and on the client when the element is created.
const vInitialGrow = {
  mounted(el: HTMLElement): void {
    el.style.flexGrow = '1'
  },
  getSSRProps(): { style: { flexGrow: number } } {
    return { style: { flexGrow: 1 } }
  },
}

const end = computed(() => Date.parse(`${props.endDate}T00:00:00Z`))
function dateOf(day: number): number {
  return end.value - (props.days - 1 - day) * DAY
}
const uptimes = computed(() => props.services.map(s => uptimeOf(s, props.days)))
const openIssues = computed(() => props.services.filter(
  s => statusOf(s, props.days - 1) !== 'up' && statusOf(s, props.days - 1) !== 'none',
))

// Widths are written straight to the bars, one flex-grow per bar.
function paint(): void {
  const rows = barsRef.value?.querySelectorAll<HTMLElement>('[data-row]')
  const { weights } = sim
  for (const row of rows ?? []) {
    const bars = row.children
    for (let i = 0; i < bars.length; i++) {
      (bars[i] as HTMLElement).style.flexGrow = weights[i].toFixed(3)
    }
  }
}

function tick(now: number): void {
  const s = sim
  s.raf = 0
  const dt = s.last ? Math.min((now - s.last) / 1000, 1 / 30) : 1 / 60
  s.last = now
  const k = 1 - Math.exp(-EASE * dt)
  let moving = false
  for (let i = 0; i < s.weights.length; i++) {
    const gap = s.target[i] - s.weights[i]
    if (Math.abs(gap) > 0.002) {
      s.weights[i] += gap * k
      moving = true
    }
    else {
      s.weights[i] = s.target[i]
    }
  }
  paint()
  if (moving) {
    s.raf = requestAnimationFrame(tick)
  }
  else {
    s.last = 0
  }
}

function focusOn(focus: number | null): void {
  const s = sim
  s.focus = focus
  swell(s.weights.length, focus, s.target)
  if (s.reduceMotion) {
    s.weights.set(s.target)
    paint()
  }
  else if (!s.raf) {
    s.raf = requestAnimationFrame(tick)
  }
}

onMounted(() => {
  sim.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
})
onBeforeUnmount(() => cancelAnimationFrame(sim.raf))

// A different number of days gives a fresh set of flat bars.
watch(() => props.days, (days) => {
  cancelAnimationFrame(sim.raf)
  sim.raf = 0
  sim.last = 0
  sim.weights = new Float64Array(days).fill(1)
  sim.target = new Float64Array(days).fill(1)
}, { flush: 'pre' })

/** The day under the pointer, found against the swollen layout. */
function dayAt(clientX: number): number {
  const rect = barsRef.value?.getBoundingClientRect()
  if (!rect) {
    return 0
  }
  const days = props.days
  const x = clamp((clientX - rect.left) / rect.width, 0, 1)
  const probe = new Float64Array(days)
  let day = Math.round(x * (days - 1))
  // Centre the swell on the bar that ends up under the pointer.
  for (let pass = 0; pass < 3; pass++) {
    day = barAt(swell(days, day, probe), x)
  }
  return day
}

function handlePointerMove(event: PointerEvent): void {
  const target = event.currentTarget as HTMLDivElement
  if (event.pointerType !== 'mouse' && !target.hasPointerCapture(event.pointerId)) {
    return
  }
  const day = dayAt(event.clientX)
  // Most moves stay on the same bar: skip the re-render and the retarget.
  if (day === active.value) {
    return
  }
  active.value = day
  focusOn(day)
}

function handlePointerDown(event: PointerEvent): void {
  if (event.pointerType === 'mouse' && event.button !== 0) {
    return
  }
  if (event.pointerType !== 'mouse') {
    (event.currentTarget as HTMLDivElement).setPointerCapture(event.pointerId)
  }
  const day = dayAt(event.clientX)
  active.value = day
  focusOn(day)
}

function handleClick(): void {
  if (active.value !== null) {
    pinned.value = pinned.value === active.value ? null : active.value
  }
}

function leave(): void {
  active.value = null
  focusOn(pinned.value)
}

function handleKeyDown(event: KeyboardEvent): void {
  const days = props.days
  const from = active.value ?? pinned.value ?? days - 1
  const moves: Record<string, number> = {
    ArrowLeft: -1,
    ArrowRight: 1,
    Home: -days,
    End: days,
  }
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    pinned.value = pinned.value === from ? null : from
    return
  }
  if (event.key === 'Escape') {
    pinned.value = null
    active.value = null
    focusOn(null)
    return
  }
  const move = moves[event.key]
  if (move === undefined) {
    return
  }
  event.preventDefault()
  const day = clamp(from + move, 0, days - 1)
  active.value = day
  focusOn(day)
}

function handleBlur(): void {
  if (active.value !== null) {
    leave()
  }
}

function handleLostPointerCapture(event: PointerEvent): void {
  // A touch's implicit capture on the bar it started on moves to this
  // element on pointerdown; that bubbling event is not the end.
  if (event.target === event.currentTarget) {
    leave()
  }
}

function handlePointerLeave(event: PointerEvent): void {
  if (event.pointerType === 'mouse') {
    leave()
  }
}

function closeDay(): void {
  pinned.value = null
  focusOn(null)
}

const shownDay = computed(() => active.value ?? pinned.value)
const summary = computed(() =>
  shownDay.value === null
    ? 'Hover a day to see what happened'
    : `${formatDay(dateOf(shownDay.value))} · ${describeDay(incidentsOn(props.services, shownDay.value))}`,
)
const logDay = computed(() => pinned.value ?? lastPinned.value)
const pinnedIncidents = computed(() =>
  logDay.value === null ? [] : incidentsOn(props.services, logDay.value),
)
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-xl select-none rounded-3xl border border-zinc-200 bg-white p-5 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
      props.class,
    )"
  >
    <div class="flex items-center justify-between gap-4">
      <p class="font-medium text-sm">
        {{ title }}
      </p>
      <p v-if="openIssues.length" class="flex items-center gap-1.5 text-amber-700 text-sm dark:text-amber-400">
        <TriangleAlert aria-hidden="true" class="size-4" />
        {{ openIssues.length }} service{{ openIssues.length > 1 ? 's' : '' }}{{ ' ' }}
        affected
      </p>
      <p v-else class="flex items-center gap-1.5 text-emerald-700 text-sm dark:text-emerald-400">
        <CircleCheck aria-hidden="true" class="size-4" />
        All systems operational
      </p>
    </div>
    <p
      aria-live="polite"
      class="mt-1 truncate text-sm text-zinc-500 tabular-nums dark:text-zinc-400"
    >
      {{ summary }}
    </p>

    <!-- eslint-disable-next-line vue-a11y/interactive-supports-focus -->
    <div
      ref="bars"
      :aria-label="`Daily status for the last ${days} days. Use the arrow keys to move between days and Enter to open one.`"
      :aria-valuemax="days"
      :aria-valuemin="1"
      :aria-valuenow="(shownDay ?? days - 1) + 1"
      :aria-valuetext="summary"
      class="mt-4 cursor-pointer touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-4 dark:focus-visible:ring-offset-zinc-950"
      role="slider"
      tabindex="0"
      @blur="handleBlur"
      @click="handleClick"
      @keydown="handleKeyDown"
      @lostpointercapture="handleLostPointerCapture"
      @pointerdown="handlePointerDown"
      @pointerleave="handlePointerLeave"
      @pointermove="handlePointerMove"
    >
      <div v-for="(service, row) in services" :key="service.name" :class="cn(row > 0 && 'mt-3')">
        <div class="mb-1.5 flex justify-between text-xs">
          <span class="font-medium">{{ service.name }}</span>
          <span class="text-zinc-500 tabular-nums dark:text-zinc-400">
            {{ uptimes[row].toFixed(2) }}%
          </span>
        </div>
        <div class="flex h-7 gap-px sm:gap-[2px]" data-row>
          <div
            v-for="day in days"
            :key="day"
            v-initial-grow
            :class="cn(
              'min-w-0 basis-0 rounded-[2px] transition-opacity duration-150 ease-out',
              BAR_COLOR[statusOf(service, day - 1)],
              shownDay !== null && day - 1 !== shownDay && 'opacity-60',
            )"
          />
        </div>
      </div>
      <div class="mt-2 flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
        <span>{{ days }} days ago</span>
        <span>Today</span>
      </div>
    </div>

    <!-- A pinned day opens its incident log. -->
    <div
      :class="cn(
        'grid transition-[grid-template-rows,opacity] duration-[260ms] ease-[cubic-bezier(0.23,1,0.32,1)]',
        pinned === null
          ? 'grid-rows-[0fr] opacity-0'
          : 'grid-rows-[1fr] opacity-100',
      )"
      :inert="pinned === null ? true : undefined"
    >
      <div class="overflow-hidden">
        <div v-if="logDay !== null" class="mt-4 rounded-2xl bg-zinc-50 p-4 dark:bg-zinc-900">
          <div class="flex items-center justify-between">
            <p class="font-medium text-sm">
              {{ formatDay(dateOf(logDay)) }}
            </p>
            <button
              aria-label="Close day"
              class="rounded-full p-1 text-zinc-500 outline-none transition-colors duration-150 ease-out hover:bg-zinc-200 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              type="button"
              @click="closeDay"
            >
              <X aria-hidden="true" class="size-3.5" />
            </button>
          </div>
          <p v-if="pinnedIncidents.length === 0" class="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            No incidents recorded. Every service was operational.
          </p>
          <div v-for="{ service, incident } in pinnedIncidents" :key="service" class="mt-3">
            <p class="flex flex-wrap items-center gap-2 text-sm">
              <span
                :class="cn(
                  'rounded-full px-2 py-0.5 font-medium text-[11px]',
                  incident.status === 'down'
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200',
                )"
              >
                {{ STATUS_TEXT[incident.status] }}
              </span>
              <span class="font-medium">{{ service }}</span>
              <span class="text-zinc-500 dark:text-zinc-400">
                {{ incident.title }} · {{ incident.minutes }} min
              </span>
            </p>
            <ol class="mt-2.5 ml-1 border-zinc-200 border-l dark:border-zinc-800">
              <li
                v-for="update in incident.updates"
                :key="`${update.time}-${update.label}`"
                class="relative pb-2.5 pl-4 text-sm last:pb-0"
              >
                <span class="absolute top-[7px] -left-[3.5px] size-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500" />
                <span class="text-zinc-500 tabular-nums dark:text-zinc-400">{{ update.time }}</span>{{ ' ' }}
                <span class="font-medium">{{ update.label }}</span>
                <span v-if="update.note" class="text-zinc-500 dark:text-zinc-400">{{ ' ' }}{{ update.note }}</span>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
