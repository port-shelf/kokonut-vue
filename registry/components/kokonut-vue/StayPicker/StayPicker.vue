<!--
  Stay Picker: a date range for booking stays. Every night shows its price, sold-out nights are hatched, and the stay is drawn as one pill that wraps from row to row as you drag across the weeks.
  Ported from Kokonut UI's stay-picker (https://kokonutui.com/docs/inputs/stay-picker, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Night } from './stay'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { AnimatePresence, motion, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import DayCell from './DayCell.vue'
import {
  ARROW_STEP,
  clipFor,
  DAY_MS,
  dayOf,
  demoNight,
  EASE_OUT,
  isoOf,
  MONTHS,
  ROW,
  segmentsFor,
  settleStay,
  summaryFor,
  WEEKDAYS,
} from './stay'

export interface StayPickerProps {
  /** First month shown, as YYYY-MM. */
  month?: string
  /** Price and availability for one night, by date (YYYY-MM-DD). */
  getNight?: (date: string) => Night
  /** Fewest nights one booking can be. */
  minNights?: number
  currency?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<StayPickerProps>(), {
  month: '2026-11',
  getNight: demoNight,
  minNights: 2,
  currency: '$',
})

const emit = defineEmits<{
  /** Called with the check-in and check-out dates (YYYY-MM-DD) and the total price when Reserve is pressed. */
  reserve: [stay: { checkIn: string, checkOut: string, total: number }]
}>()

const [initialYear, initialMonth] = props.month.split('-').map(Number)
const view = ref({ year: initialYear, month: initialMonth - 1 })
const direction = ref(1)
const start = ref<number | null>(null)
const end = ref<number | null>(null)
const hover = ref<number | null>(null)
const note = ref<string | null>(null)
const reserved = ref(false)
const reduceMotion = useReducedMotion()

let dragging = false
// The month grid is keyed, so a ref on it goes null once the old month
// finishes leaving; the card itself stays put.
const rootRef = useTemplateRef<HTMLDivElement>('root')
let noteTimer: ReturnType<typeof setTimeout> | undefined

onBeforeUnmount(() => clearTimeout(noteTimer))

const first = computed(() => dayOf(view.value.year, view.value.month, 1))
const daysIn = computed(() => new Date(Date.UTC(view.value.year, view.value.month + 1, 0)).getUTCDate())
const lead = computed(() => (new Date(first.value * DAY_MS).getUTCDay() + 6) % 7)
const rows = computed(() => Math.ceil((lead.value + daysIn.value) / 7))
const monthNights = computed(() => {
  const nights = new Map<number, Night>()
  for (let i = 0; i < daysIn.value; i++) {
    nights.set(first.value + i, props.getNight(isoOf(first.value + i)))
  }
  return nights
})
function nightOf(day: number): Night {
  return monthNights.value.get(day) ?? props.getNight(isoOf(day))
}

const days = computed(() => Array.from({ length: daysIn.value }, (_, i) => first.value + i))
// The month's lowest price is marked, so the good nights stand out.
const cheap = computed(() => {
  const prices = days.value
    .filter(d => !nightOf(d).blocked)
    .map(d => nightOf(d).price)
  return prices.length ? Math.min(...prices) : 0
})

function say(text: string): void {
  note.value = text
  clearTimeout(noteTimer)
  noteTimer = setTimeout(() => {
    note.value = null
  }, 2600)
}

function settle(from: number, to: number, speak: boolean): number | null {
  const result = settleStay(from, to, props.minNights, d => nightOf(d).blocked)
  if (speak && result.note) {
    say(result.note)
  }
  return result.end
}

const picking = computed(() => start.value !== null && end.value === null)
const shownEnd = computed(() =>
  picking.value && hover.value !== null && hover.value > start.value!
    ? settle(start.value!, hover.value, false)
    : end.value)

function begin(day: number): void {
  if (nightOf(day).blocked) {
    say('Sold out that night')
    return
  }
  start.value = day
  end.value = null
  reserved.value = false
}

function choose(day: number): void {
  if (start.value === null || end.value !== null || day <= start.value) {
    begin(day)
    return
  }
  const out = settle(start.value, day, true)
  if (out === null) {
    return
  }
  end.value = out
  hover.value = null
}

function dayAt(event: PointerEvent): number | null {
  const el = document.elementFromPoint(event.clientX, event.clientY)
  const cell = el?.closest<HTMLElement>('[data-day]')
  return cell ? Number(cell.dataset.day) : null
}

function onPointerDown(event: PointerEvent): void {
  if (event.button !== 0) {
    return
  }
  const day = dayAt(event)
  if (day === null) {
    return
  }
  dragging = true
  // A press on a fresh day starts a stay; a press while picking ends one.
  if (start.value === null || end.value !== null || day <= start.value) {
    begin(day)
  }
  const grid = event.currentTarget as HTMLElement
  grid.setPointerCapture(event.pointerId)
}

function onPointerCancel(): void {
  dragging = false
}

function onPointerMove(event: PointerEvent): void {
  const day = dayAt(event)
  if (day === null) {
    return
  }
  if (start.value !== null && end.value === null) {
    hover.value = day
  }
}

function onPointerUp(event: PointerEvent): void {
  if (!dragging) {
    return
  }
  dragging = false
  const day = dayAt(event)
  if (day !== null && start.value !== null && day > start.value && end.value === null) {
    choose(day)
  }
}

function go(delta: number): void {
  direction.value = delta
  const m = view.value.month + delta
  view.value = {
    year: view.value.year + Math.floor(m / 12),
    month: ((m % 12) + 12) % 12,
  }
}

function onKeyDown(event: KeyboardEvent, day: number): void {
  if (event.key in ARROW_STEP) {
    event.preventDefault()
    const next = day + ARROW_STEP[event.key]
    const focusDay = (): void => {
      rootRef.value
        ?.querySelector<HTMLElement>(`[data-day="${next}"]`)
        ?.focus()
    }
    if (next < first.value || next >= first.value + daysIn.value) {
      // Off the edge of the month: turn the page, then land on the day.
      go(next < first.value ? -1 : 1)
      requestAnimationFrame(focusDay)
    }
    else {
      focusDay()
    }
    if (start.value !== null && end.value === null) {
      hover.value = next
    }
  }
  else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    choose(day)
  }
}

const segments = computed(() =>
  segmentsFor(start.value, shownEnd.value ?? null, first.value, daysIn.value, lead.value))

const total = computed(() => {
  if (start.value === null || end.value === null) {
    return 0
  }
  let sum = 0
  for (let day = start.value; day < end.value; day++) {
    sum += nightOf(day).price
  }
  return sum
})
function money(n: number): string {
  return `${props.currency}${n.toLocaleString('en-US')}`
}

const spring = computed(() => reduceMotion.value
  ? { duration: 0 }
  : { type: 'spring' as const, duration: 0.35, bounce: 0 })
const fade = computed(() => ({ duration: reduceMotion.value ? 0 : 0.18, ease: EASE_OUT }))

const summary = computed(() => summaryFor(start.value, end.value))
// The one day Tab lands on: check-in when it's in this month, else the 1st.
const tabDay = computed(() =>
  start.value !== null && start.value >= first.value && start.value < first.value + daysIn.value
    ? start.value
    : first.value)

function onReserve(): void {
  if (start.value === null || end.value === null) {
    return
  }
  emit('reserve', { checkIn: isoOf(start.value), checkOut: isoOf(end.value), total: total.value })
  reserved.value = true
}
</script>

<template>
  <div
    ref="root"
    :class="cn(
      'w-full max-w-sm select-none rounded-3xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950',
      props.class,
    )"
  >
    <div class="flex items-center justify-between px-1">
      <div class="relative h-5 flex-1 overflow-hidden">
        <AnimatePresence :custom="direction" :initial="false" mode="popLayout">
          <motion.p
            :key="`${view.year}-${view.month}`"
            :animate="{ opacity: 1, x: 0 }"
            class="font-medium text-sm text-zinc-900 dark:text-zinc-100"
            :exit="{ opacity: 0, x: -12 * direction }"
            :initial="{ opacity: 0, x: 12 * direction }"
            :transition="fade"
          >
            {{ MONTHS[view.month] }} {{ view.year }}
          </motion.p>
        </AnimatePresence>
      </div>
      <div class="flex gap-1">
        <button
          v-for="delta in [-1, 1]"
          :key="delta"
          :aria-label="delta < 0 ? 'Previous month' : 'Next month'"
          class="flex size-8 items-center justify-center rounded-full text-zinc-500 outline-none transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
          type="button"
          @click="go(delta)"
        >
          <ChevronLeft v-if="delta < 0" aria-hidden="true" class="size-4" />
          <ChevronRight v-else aria-hidden="true" class="size-4" />
        </button>
      </div>
    </div>

    <!-- Upstream's zinc-400 / dark zinc-500 weekday labels fell under 4.5:1; they sit at zinc-500 / dark zinc-400 here. -->
    <div class="mt-3 grid grid-cols-7 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
      <span v-for="d in WEEKDAYS" :key="d">{{ d }}</span>
    </div>

    <AnimatePresence :custom="direction" :initial="false" mode="popLayout">
      <motion.div
        :key="`${view.year}-${view.month}`"
        :animate="{ opacity: 1, x: 0 }"
        class="mt-1"
        :exit="{ opacity: 0, x: -16 * direction }"
        :initial="{ opacity: 0, x: 16 * direction }"
        :transition="fade"
      >
        <!-- The grid only routes the pointer to the day buttons inside it; keys are handled on each day. -->
        <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
        <div
          class="relative touch-none"
          :style="{ height: `${rows * ROW}px` }"
          @pointercancel="onPointerCancel"
          @pointerdown="onPointerDown"
          @pointerleave="hover = null"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
        >
          <!-- The stay: one pill per row, ends rounded only where the stay
              really starts and stops, so it reads as a single shape. -->
          <motion.div
            v-for="s in segments"
            :key="s.row"
            :animate="{ clipPath: clipFor(s), opacity: 1 }"
            aria-hidden="true"
            :class="cn(
              'pointer-events-none absolute inset-x-0 h-11 bg-zinc-100 dark:bg-zinc-800/70',
              picking && 'bg-zinc-100/70 dark:bg-zinc-800/50',
            )"
            :initial="{
              clipPath: clipFor({
                ...s,
                to: s.from,
                roundLeft: true,
                roundRight: true,
              }),
              opacity: 0,
            }"
            :style="{ top: `${s.row * ROW + (ROW - 44) / 2}px` }"
            :transition="{ ...spring, opacity: fade }"
          />

          <DayCell
            v-for="(day, i) in days"
            :key="day"
            :cell="i + lead"
            :cheap="cheap"
            :day="day"
            :edge="day === start || day === end || (day === shownEnd && !picking)"
            :focusable="day === tabDay"
            :hover-end="picking && day === shownEnd"
            :in-stay="start !== null && shownEnd != null && day > start && day < shownEnd"
            :label="i + 1"
            :money="money"
            :night="nightOf(day)"
            @keydown="onKeyDown"
          />
        </div>
      </motion.div>
    </AnimatePresence>

    <div aria-live="polite" class="relative mt-2 h-4 px-1 text-xs">
      <AnimatePresence :initial="false" mode="popLayout">
        <!-- orange-600 on white was 3.56:1 upstream; the hint reads at orange-700. -->
        <motion.p
          :key="note ?? summary"
          :animate="{ opacity: 1, y: 0 }"
          :class="cn(
            note
              ? 'text-orange-700 dark:text-orange-400'
              : 'text-zinc-500 dark:text-zinc-400',
          )"
          :exit="{ opacity: 0, y: -4 }"
          :initial="{ opacity: 0, y: 4 }"
          :transition="fade"
        >
          {{ note ?? summary }}
        </motion.p>
      </AnimatePresence>
    </div>

    <div class="mt-3 flex items-center justify-between gap-3 border-zinc-100 border-t px-1 pt-3 dark:border-zinc-900">
      <div class="min-w-0 leading-tight">
        <p class="text-xs text-zinc-500 dark:text-zinc-400">
          Total
        </p>
        <div class="relative h-6 overflow-hidden">
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.p
              :key="total"
              :animate="{ opacity: 1, y: 0 }"
              class="font-semibold text-lg text-zinc-900 tabular-nums tracking-tight dark:text-zinc-50"
              :exit="{ opacity: 0, y: -10 }"
              :initial="{ opacity: 0, y: 10 }"
              :transition="fade"
            >
              {{ total ? money(total) : '—' }}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
      <!-- emerald-600 under white text was 3.77:1 upstream; the reserved state reads at emerald-700. -->
      <button
        :aria-disabled="!total"
        :class="cn(
          'h-10 shrink-0 rounded-full px-5 font-medium text-sm outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950',
          reserved
            && 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950',
          !reserved
            && (total
              ? 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white'
              : 'bg-zinc-100 text-zinc-400 dark:bg-zinc-900 dark:text-zinc-600'),
        )"
        type="button"
        @click="onReserve"
      >
        {{ reserved ? 'Reserved' : 'Reserve' }}
      </button>
    </div>
  </div>
</template>
