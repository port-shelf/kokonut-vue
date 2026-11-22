<!--
  Slot Picker: book a meeting on a real day rail. Click a free gap and the meeting lands there; drag it and it hops over what is already booked.
  Ported from Kokonut UI's slot-picker (https://kokonutui.com/docs/inputs/slot-picker, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { SlotDay, SlotHost } from './slot'
import { Check, Globe } from '@lucide/vue'
import { motion, useReducedMotion } from 'motion-v'
import { computed, ref, useId, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Blocked from './Blocked.vue'
import ConfirmBar from './ConfirmBar.vue'
import DayStrip from './DayStrip.vue'
import { DEFAULT_HOST, DEMO_DAYS } from './defaults'
import { clock, EASE_OUT, lengthLabel, longDate, nearest, PX, range, startsFor } from './slot'

export interface SlotPickerProps {
  /** Who you're booking. `offset` is their clock minus yours, in minutes. */
  host?: SlotHost
  days?: SlotDay[]
  /** Lengths offered, in minutes. */
  durations?: number[]
  /** The guest's time zone, shown under the rail. */
  timezone?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<SlotPickerProps>(), {
  host: () => DEFAULT_HOST,
  days: () => DEMO_DAYS,
  durations: () => [30, 60, 90],
  timezone: 'Eastern Time, New York',
})

const emit = defineEmits<{
  /** Called with the date, start (minutes from midnight) and length when Confirm is pressed. */
  book: [slot: { date: string, start: number, minutes: number }]
}>()

const minutes = ref(props.durations[0] ?? 30)
const dayIndex = ref(0)
const start = ref<number | null>(null)
const ghost = ref<number | null>(null)
const dragging = ref(false)
const booked = ref(false)
const railRef = useTemplateRef<HTMLDivElement>('rail')
const meetingRef = useTemplateRef<HTMLButtonElement>('meeting')
// Scopes the sliding highlights, so two pickers on a page don't share them.
const layoutScope = useId()
let grab = 0
const reduceMotion = useReducedMotion()

const day = computed(() => props.days[dayIndex.value])
const starts = computed(() => day.value ? startsFor(day.value, minutes.value) : [])
const from = computed(() => Math.min(...props.days.map(d => d.open[0])))
const to = computed(() => Math.max(...props.days.map(d => d.open[1])))
const hours = computed(() => {
  const out: number[] = []
  for (let t = Math.ceil(from.value / 60) * 60; t <= to.value; t += 60) {
    out.push(t)
  }
  return out
})
const railHeight = computed(() => `${(to.value - from.value) * PX}px`)

const spring = computed(() => reduceMotion.value
  ? { duration: 0 }
  : { type: 'spring' as const, duration: 0.35, bounce: 0 })
const fade = computed(() => ({ duration: reduceMotion.value ? 0 : 0.18, ease: EASE_OUT }))

/** Minutes on the rail under the pointer. */
function minuteAt(event: PointerEvent): number {
  const rect = railRef.value?.getBoundingClientRect()
  return rect ? from.value + (event.clientY - rect.top) / PX : from.value
}

function place(next: number | null): void {
  start.value = next
  booked.value = false
}

function onDown(event: PointerEvent): void {
  if (event.button !== 0) {
    return
  }
  const at = minuteAt(event)
  const onBlock = start.value !== null && at >= start.value && at <= start.value + minutes.value
  // Grab the meeting where you held it; a click elsewhere drops it there.
  grab = onBlock && start.value !== null ? at - start.value : minutes.value / 2
  if (!onBlock) {
    place(nearest(starts.value, at - minutes.value / 2))
  }
  const rail = event.currentTarget as HTMLElement
  rail.setPointerCapture(event.pointerId)
  dragging.value = true
  ghost.value = null
}

function onMove(event: PointerEvent): void {
  const at = minuteAt(event)
  if (dragging.value) {
    const next = nearest(starts.value, at - grab)
    if (next !== start.value) {
      place(next)
    }
    return
  }
  const over = start.value !== null && at >= start.value && at <= start.value + minutes.value
  ghost.value = event.pointerType === 'mouse' && !over && !booked.value
    ? nearest(starts.value, at - minutes.value / 2)
    : null
}

function onKey(event: KeyboardEvent): void {
  if (start.value === null) {
    return
  }
  const list = starts.value
  const index = list.indexOf(start.value)
  const moves: Record<string, number | undefined> = {
    ArrowUp: list[Math.max(0, index - 1)],
    ArrowDown: list[Math.min(list.length - 1, index + 1)],
    Home: list[0],
    End: list.at(-1),
  }
  if (event.key in moves) {
    event.preventDefault()
    place(moves[event.key] ?? start.value)
  }
}

function pickMinutes(next: number): void {
  minutes.value = next
  if (day.value && start.value !== null) {
    // Grow in place when it fits; otherwise move to the closest gap.
    const fits = startsFor(day.value, next)
    place(fits.includes(start.value) ? start.value : nearest(fits, start.value))
  }
}

// Keyboard way in before anything is placed: Enter or Space on the rail
// drops the meeting in the first free gap, then the arrows move it.
function placeFirst(event: MouseEvent): void {
  if (event.detail !== 0 || starts.value.length === 0) {
    return
  }
  place(starts.value[0])
  requestAnimationFrame(() => meetingRef.value?.focus())
}

function pickDay(index: number): void {
  dayIndex.value = index
  place(null)
}

function onConfirm(): void {
  if (!day.value || start.value === null || booked.value) {
    return
  }
  emit('book', { date: day.value.date, start: start.value, minutes: minutes.value })
  booked.value = true
}

const initials = computed(() => props.host.name
  .split(' ')
  .map(p => p[0])
  .join('')
  .slice(0, 2))
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-sm rounded-3xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950',
      props.class,
    )"
  >
    <div class="flex items-center gap-3">
      <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-sky-100 font-medium text-sky-700 text-xs dark:bg-sky-500/15 dark:text-sky-300">
        {{ initials }}
      </span>
      <div class="min-w-0 flex-1 leading-tight">
        <p class="truncate font-medium text-sm text-zinc-900 dark:text-zinc-100">
          {{ host.title }}
        </p>
        <p class="truncate text-xs text-zinc-500 dark:text-zinc-400">
          {{ `with ${host.name}` }}
        </p>
      </div>
    </div>

    <div class="mt-4 flex rounded-full bg-zinc-100 p-0.5 dark:bg-zinc-900">
      <button
        v-for="d in durations"
        :key="d"
        :aria-pressed="d === minutes"
        :class="cn(
          'relative z-10 h-8 flex-1 rounded-full font-medium text-xs tabular-nums outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400',
          d === minutes
            ? 'text-zinc-900 dark:text-zinc-50'
            : 'text-zinc-600 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200',
        )"
        type="button"
        @click="pickMinutes(d)"
      >
        <motion.span
          v-if="d === minutes"
          class="absolute inset-0 -z-10 rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.08)] dark:bg-zinc-700"
          :layout-id="`${layoutScope}-length`"
          :transition="spring"
        />{{ lengthLabel(d) }}
      </button>
    </div>

    <DayStrip
      :active="dayIndex"
      :days="days"
      :layout-id="`${layoutScope}-day`"
      :minutes="minutes"
      :spring="spring"
      @pick="pickDay"
    />

    <!-- The day: hour lines, what's taken, and the meeting you're placing. -->
    <div class="mt-4 flex gap-2">
      <div
        aria-hidden="true"
        class="relative w-9 shrink-0"
        :style="{ height: railHeight }"
      >
        <span
          v-for="t in hours"
          :key="t"
          class="absolute right-0 -translate-y-1/2 text-[10px] text-zinc-500 tabular-nums dark:text-zinc-400"
          :style="{ top: `${(t - from) * PX}px` }"
        >
          {{ clock(t) }}
        </span>
      </div>
      <!-- The rail routes pointer drags; keyboard users get the buttons inside it. -->
      <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
      <div
        ref="rail"
        :class="cn(
          'relative flex-1 touch-none select-none',
          dragging ? 'cursor-grabbing' : 'cursor-pointer',
        )"
        :style="{ height: railHeight }"
        @pointercancel="dragging = false"
        @pointerdown="onDown"
        @pointerleave="ghost = null"
        @pointermove="onMove"
        @pointerup="dragging = false"
      >
        <button
          v-if="start === null"
          :aria-label="`${day ? longDate(day.date) : 'Day'}: no time picked. Press Enter to place a ${lengthLabel(minutes)} meeting in the first free gap.`"
          class="pointer-events-none absolute inset-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
          type="button"
          @click="placeFirst"
        />
        <span
          v-for="t in hours"
          :key="t"
          class="absolute inset-x-0 border-zinc-100 border-t dark:border-zinc-900"
          :style="{ top: `${(t - from) * PX}px` }"
        />
        <Blocked
          v-if="day && day.open[0] > from"
          :from="from"
          :span="[from, day.open[0]]"
        />
        <Blocked
          v-if="day && day.open[1] < to"
          :from="from"
          :span="[day.open[1], to]"
        />
        <template v-if="day">
          <Blocked
            v-for="span in day.busy"
            :key="`${day.date}-${span[0]}`"
            :from="from"
            label="Busy"
            :span="span"
          />
        </template>

        <div
          v-if="ghost !== null && start !== ghost"
          class="pointer-events-none absolute inset-x-0 rounded-lg border border-sky-400 border-dashed bg-sky-50/60 dark:border-sky-500/60 dark:bg-sky-500/10"
          :style="{ top: `${(ghost - from) * PX}px`, height: `${minutes * PX}px` }"
        >
          <span class="absolute top-1 left-2 font-medium text-[10px] text-sky-700 tabular-nums leading-3 dark:text-sky-300">
            {{ range(ghost, minutes) }}
          </span>
        </div>

        <motion.div
          v-if="start !== null"
          :key="dayIndex"
          :animate="{ y: (start - from) * PX, height: minutes * PX }"
          class="absolute inset-x-0 top-0"
          :initial="{ y: (start - from) * PX, height: minutes * PX }"
          :transition="spring"
        >
          <button
            ref="meeting"
            :aria-label="`${longDate(day?.date ?? '')}, ${range(start, minutes)}. Arrow keys move it.`"
            :class="cn(
              'flex h-full w-full items-start gap-1 overflow-hidden rounded-lg px-2 py-1 text-left font-medium text-[11px] tabular-nums leading-4 outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950',
              booked
                ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950'
                : 'bg-sky-700 text-white shadow-[0_1px_2px_rgb(2_132_199/0.3)] dark:bg-sky-500 dark:text-sky-950',
              !(booked || dragging) && 'cursor-grab',
            )"
            type="button"
            @keydown="onKey"
          >
            <Check
              v-if="booked"
              aria-hidden="true"
              class="mt-0.5 size-3 shrink-0"
              :stroke-width="3"
            />
            <span class="truncate">{{ range(start, minutes) }}</span>
          </button>
        </motion.div>
      </div>
    </div>

    <p class="mt-3 flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
      <Globe aria-hidden="true" class="size-3" />
      {{ timezone }}
    </p>

    <ConfirmBar
      :booked="booked"
      :day="day"
      :fade="fade"
      :host="host"
      :minutes="minutes"
      :start="start"
      @confirm="onConfirm"
    />
  </div>
</template>
