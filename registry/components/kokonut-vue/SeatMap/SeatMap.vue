<!--
  Seat Map: pick seats for a show. Drag along a row to take several, and it points out any single seat you'd leave stranded.
  Ported from Kokonut UI's seat-map (https://kokonutui.com/docs/inputs/seat-map, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Paint, Seat, SeatTier } from './seats'
import { Accessibility, X } from '@lucide/vue'
import { AnimatePresence, motion, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_TAKEN, DEFAULT_TIERS } from './defaults'
import Legend from './Legend.vue'
import { EASE_OUT, seatOrder } from './seats'

export interface SeatMapProps {
  title?: string
  subtitle?: string
  tiers?: SeatTier[]
  /** Seats per block, left to right, with an aisle between blocks. */
  blocks?: number[]
  /** Seat ids already sold, like "D7". */
  taken?: string[]
  /** Seats with wheelchair space. */
  accessible?: string[]
  defaultSelected?: string[]
  /** Most seats one booking can hold. */
  maxSeats?: number
  currency?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<SeatMapProps>(), {
  title: 'Dune: Part Three',
  subtitle: 'Today · 19:30 · Screen 4',
  tiers: () => DEFAULT_TIERS,
  blocks: () => [3, 6, 3],
  taken: () => DEFAULT_TAKEN,
  accessible: () => ['A1', 'A12'],
  defaultSelected: () => [],
  maxSeats: 8,
  currency: '$',
})

const emit = defineEmits<{
  /** Called with the picked seat ids whenever the selection changes. */
  change: [seats: string[]]
  /** Called with the picked seat ids and the total price when Continue is pressed. */
  continue: [seats: string[], total: number]
}>()

const selected = ref<string[]>(props.defaultSelected)
const focused = ref<string | null>(null)
const limitHit = ref(false)
let limitTimer: ReturnType<typeof setTimeout> | undefined
const reduceMotion = useReducedMotion()
let paintState: Paint | null = null

onBeforeUnmount(() => clearTimeout(limitTimer))
const gridRef = useTemplateRef<HTMLFieldSetElement>('grid')

const perRow = computed(() => props.blocks.reduce((a, b) => a + b, 0))
const takenSet = computed(() => new Set(props.taken))
const accessibleSet = computed(() => new Set(props.accessible))

const seats = computed(() => {
  const map = new Map<string, Seat>()
  for (const tier of props.tiers) {
    for (const row of tier.rows) {
      let number = 1
      props.blocks.forEach((size, block) => {
        for (let i = 0; i < size; i++) {
          map.set(`${row}${number}`, {
            id: `${row}${number}`,
            row,
            number,
            block,
            tier,
          })
          number += 1
        }
      })
    }
  }
  return map
})

const rows = computed(() => props.tiers.flatMap(tier => tier.rows))
const selectedSet = computed(() => new Set(selected.value))
const picked = computed(() => selected.value
  .map(id => seats.value.get(id))
  .filter((seat): seat is Seat => Boolean(seat))
  .sort(seatOrder))
const total = computed(() => picked.value.reduce((sum, seat) => sum + seat.tier.price, 0))

// A free seat boxed in by the booking on one side and a sold seat, the
// booking or the aisle on the other is one nobody will buy.
const stranded = computed(() => {
  const blocked = (id: string, block: number): boolean => {
    const seat = seats.value.get(id)
    return (
      !seat || seat.block !== block || takenSet.value.has(id) || selectedSet.value.has(id)
    )
  }
  const result: string[] = []
  for (const seat of seats.value.values()) {
    if (takenSet.value.has(seat.id) || selectedSet.value.has(seat.id)) {
      continue
    }
    const left = `${seat.row}${seat.number - 1}`
    const right = `${seat.row}${seat.number + 1}`
    const touchesBooking = selectedSet.value.has(left) || selectedSet.value.has(right)
    if (
      touchesBooking
      && blocked(left, seat.block)
      && blocked(right, seat.block)
    ) {
      result.push(seat.id)
    }
  }
  return result
})
const strandedSet = computed(() => new Set(stranded.value))

function update(next: string[]): void {
  selected.value = next
  emit('change', next)
}

function paintRange(paint: Paint, to: number): void {
  const low = Math.min(paint.from, to)
  const high = Math.max(paint.from, to)
  const ids: string[] = []
  for (let n = low; n <= high; n++) {
    const id = `${paint.row}${n}`
    if (!takenSet.value.has(id)) {
      ids.push(id)
    }
  }
  if (paint.mode === 'remove') {
    update(paint.base.filter(id => !ids.includes(id)))
    return
  }
  const next = [...new Set([...paint.base, ...ids])]
  if (next.length > props.maxSeats) {
    limitHit.value = true
    clearTimeout(limitTimer)
    limitTimer = setTimeout(() => {
      limitHit.value = false
    }, 2000)
    return
  }
  update(next)
}

function seatFrom(target: EventTarget | null): Seat | undefined {
  const element
    = target instanceof Element
      ? target.closest<HTMLElement>('[data-seat]')
      : null
  return element ? seats.value.get(element.dataset.seat ?? '') : undefined
}

// The grid holds the pointer, not the seat, so the drag survives crossing
// from one seat to the next.
function onPointerDown(event: PointerEvent): void {
  const seat = seatFrom(event.target)
  if (!seat || takenSet.value.has(seat.id) || event.button !== 0) {
    return
  }
  const grid = event.currentTarget as HTMLElement
  grid.setPointerCapture(event.pointerId)
  const paint: Paint = {
    row: seat.row,
    from: seat.number,
    mode: selectedSet.value.has(seat.id) ? 'remove' : 'add',
    base: selected.value,
  }
  paintState = paint
  paintRange(paint, seat.number)
}

function onPointerMove(event: PointerEvent): void {
  const paint = paintState
  if (!paint) {
    return
  }
  const seat = seatFrom(
    document.elementFromPoint(event.clientX, event.clientY),
  )
  if (seat && seat.row === paint.row) {
    paintRange(paint, seat.number)
  }
}

function endPaint(): void {
  paintState = null
}

// Clicks from a pointer are handled by the paint above; this is Enter and
// Space on a focused seat.
function onSeatClick(event: MouseEvent, seat: Seat): void {
  if (event.detail !== 0 || takenSet.value.has(seat.id)) {
    return
  }
  const mode = selectedSet.value.has(seat.id) ? 'remove' : 'add'
  paintRange(
    { row: seat.row, from: seat.number, mode, base: selected.value },
    seat.number,
  )
}

const MOVES: Record<string, [number, number]> = {
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
}

function onGridKeyDown(event: KeyboardEvent): void {
  const seat = seatFrom(event.target)
  if (!seat) {
    return
  }
  const rowIndex = rows.value.indexOf(seat.row)
  const move = MOVES[event.key]
  if (!move) {
    return
  }
  event.preventDefault()
  const row
    = rows.value[Math.min(rows.value.length - 1, Math.max(0, rowIndex + move[0]))]
  const number = Math.min(perRow.value, Math.max(1, seat.number + move[1]))
  const id = `${row}${number}`
  focused.value = id
  gridRef.value?.querySelector<HTMLElement>(`[data-seat="${id}"]`)?.focus()
}

const tabStop = computed(() =>
  focused.value ?? picked.value[0]?.id ?? `${rows.value.at(-1)}${Math.ceil(perRow.value / 2)}`)

const columns = computed(() => props.blocks
  .map(size => `repeat(${size}, minmax(0, 1fr))`)
  .join(' 0.75rem '))

function money(value: number): string {
  return `${props.currency}${value.toLocaleString('en-US')}`
}

function seatLabel(seat: Seat): string {
  const base = `Row ${seat.row}, seat ${seat.number}, ${seat.tier.name}, ${money(seat.tier.price)}${accessibleSet.value.has(seat.id) ? ', wheelchair space' : ''}`
  return takenSet.value.has(seat.id) ? `${base}, sold` : base
}

const message = computed(() => {
  let text: string | null = null
  if (limitHit.value) {
    text = `Up to ${props.maxSeats} seats per booking`
  }
  if (stranded.value.length > 0) {
    text = `${stranded.value.join(', ')} would be left on its own. Try moving over one.`
    if (stranded.value.length > 1) {
      text = `${stranded.value.join(', ')} would be left on their own. Try moving over one.`
    }
  }
  return text
})

const summary = computed(() => picked.value.length > 0
  ? `${picked.value.length} ${picked.value.length === 1 ? 'seat' : 'seats'}`
  : 'Pick your seats')

function onContinue(): void {
  emit('continue', picked.value.map(seat => seat.id), total.value)
}
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950',
      props.class,
    )"
  >
    <div class="flex items-baseline justify-between gap-3">
      <div class="min-w-0">
        <p class="truncate font-semibold text-zinc-900 dark:text-zinc-50">
          {{ title }}
        </p>
        <p class="text-sm text-zinc-500 dark:text-zinc-400">
          {{ subtitle }}
        </p>
      </div>
      <p class="shrink-0 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
        {{ perRow * rows.length - taken.length - selected.length }} left
      </p>
    </div>

    <!-- The screen, curved toward the seats. -->
    <div class="relative mx-auto mt-6 w-[86%]">
      <svg
        aria-hidden="true"
        class="h-4 w-full overflow-visible"
        preserveAspectRatio="none"
        viewBox="0 0 100 10"
      >
        <title>Screen</title>
        <path
          class="stroke-zinc-300 dark:stroke-zinc-700"
          d="M0 9 Q50 0 100 9"
          fill="none"
          stroke-linecap="round"
          stroke-width="2"
          vector-effect="non-scaling-stroke"
        />
      </svg>
      <!-- Upstream's zinc-400 / dark zinc-500 labels fell under 4.5:1; they sit at zinc-500 / dark zinc-400 here. -->
      <p class="text-center text-[10px] text-zinc-500 tracking-[0.2em] dark:text-zinc-400">
        SCREEN
      </p>
    </div>

    <!-- The grid only routes drags and arrow keys to the seat buttons inside it. -->
    <!-- eslint-disable-next-line vue-a11y/no-noninteractive-element-interactions, vue-a11y/no-static-element-interactions -->
    <fieldset
      ref="grid"
      class="mt-4 touch-pan-y select-none"
      @keydown="onGridKeyDown"
      @lostpointercapture="endPaint"
      @pointercancel="endPaint"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="endPaint"
    >
      <legend class="sr-only">
        Seats
      </legend>
      <div
        v-for="(tier, tierIndex) in tiers"
        :key="tier.name"
        :class="cn(tierIndex > 0 && 'mt-3')"
      >
        <p class="mb-1.5 flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
          <span class="h-px flex-1 bg-zinc-100 dark:bg-zinc-900" />
          {{ `${tier.name} · ${money(tier.price)}` }}
          <span class="h-px flex-1 bg-zinc-100 dark:bg-zinc-900" />
        </p>
        <div class="space-y-1">
          <div
            v-for="row in tier.rows"
            :key="row"
            class="flex items-center gap-2"
          >
            <span class="w-3 text-center font-medium text-[10px] text-zinc-500 dark:text-zinc-400">
              {{ row }}
            </span>
            <div
              class="grid flex-1 gap-1"
              :style="{ gridTemplateColumns: columns }"
            >
              <template v-for="i in perRow" :key="`${row}${i}`">
                <!-- Aisles are empty grid tracks between blocks. -->
                <button
                  v-if="seats.get(`${row}${i}`)"
                  :aria-disabled="takenSet.has(`${row}${i}`)"
                  :aria-label="seatLabel(seats.get(`${row}${i}`)!)"
                  :aria-pressed="selectedSet.has(`${row}${i}`)"
                  :class="cn(
                    'group/seat relative flex aspect-[1/0.92] items-center justify-center rounded-t-[7px] rounded-b-[4px] outline-none',
                    'transition-[background-color,box-shadow,color] duration-150 ease-out',
                    'focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-zinc-950',
                    takenSet.has(`${row}${i}`)
                      && 'cursor-not-allowed bg-[repeating-linear-gradient(135deg,var(--tw-gradient-from)_0_2px,transparent_2px_4px)] from-zinc-200 dark:from-zinc-800',
                    !(takenSet.has(`${row}${i}`) || selectedSet.has(`${row}${i}`))
                      && 'cursor-pointer bg-zinc-100 text-zinc-500 shadow-[inset_0_0_0_1px_rgb(113_113_122)] hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800',
                    selectedSet.has(`${row}${i}`)
                      && 'cursor-pointer bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900',
                    strandedSet.has(`${row}${i}`)
                      && 'shadow-[inset_0_0_0_1.5px_rgb(234_88_12)] dark:shadow-[inset_0_0_0_1.5px_rgb(251_146_60)]',
                  )"
                  :data-seat="`${row}${i}`"
                  :style="{ gridColumn: i + seats.get(`${row}${i}`)!.block }"
                  :tabindex="tabStop === `${row}${i}` ? 0 : -1"
                  type="button"
                  @click="onSeatClick($event, seats.get(`${row}${i}`)!)"
                  @focus="focused = `${row}${i}`"
                >
                  <Accessibility
                    v-if="accessibleSet.has(`${row}${i}`) && !takenSet.has(`${row}${i}`)"
                    aria-hidden="true"
                    class="size-[60%]"
                    :stroke-width="2"
                  />
                  <!-- The seat number shows on yours, rising in as it is picked. -->
                  <span
                    v-if="!accessibleSet.has(`${row}${i}`)"
                    :class="cn(
                      'font-medium text-[9px] tabular-nums leading-none transition-[opacity,translate] ease-out',
                      'duration-200 motion-reduce:duration-0',
                      selectedSet.has(`${row}${i}`)
                        ? 'translate-y-0 opacity-100'
                        : 'translate-y-0.5 opacity-0',
                    )"
                  >{{ i }}</span>
                </button>
              </template>
            </div>
            <span class="w-3 text-center font-medium text-[10px] text-zinc-500 dark:text-zinc-400">
              {{ row }}
            </span>
          </div>
        </div>
      </div>
    </fieldset>

    <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
      <Legend
        label="Free"
        swatch-class="bg-zinc-100 ring-1 ring-zinc-200 ring-inset dark:bg-zinc-900 dark:ring-zinc-800"
      />
      <Legend label="Yours" swatch-class="bg-zinc-900 dark:bg-zinc-100" />
      <Legend
        label="Sold"
        swatch-class="bg-[repeating-linear-gradient(135deg,var(--tw-gradient-from)_0_2px,transparent_2px_4px)] from-zinc-300 dark:from-zinc-700"
      />
      <span class="ml-auto">Drag along a row to pick several</span>
    </div>

    <div class="mt-4 border-zinc-200 border-t pt-4 dark:border-zinc-800">
      <div class="flex min-h-7 flex-wrap gap-1.5">
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.p
            v-if="picked.length === 0"
            key="empty"
            :animate="{ opacity: 1 }"
            class="text-sm text-zinc-500 leading-7 dark:text-zinc-400"
            :exit="{ opacity: 0, transition: { duration: 0.08 } }"
            :initial="{ opacity: 0 }"
          >
            No seats yet
          </motion.p>
          <motion.button
            v-for="seat in picked"
            :key="seat.id"
            :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
            :aria-label="`Remove ${seat.id}`"
            class="group/chip inline-flex h-7 items-center gap-1 rounded-full bg-zinc-100 pr-1.5 pl-2.5 font-medium text-xs text-zinc-900 tabular-nums outline-none transition-colors duration-150 hover:bg-zinc-200 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
            :exit="{
              opacity: 0,
              y: 6,
              filter: 'blur(2px)',
              transition: { duration: 0.12 },
            }"
            :initial="{ opacity: 0, y: -8, filter: 'blur(2px)' }"
            :layout="reduceMotion ? false : 'position'"
            :transition="{ duration: 0.22, ease: EASE_OUT }"
            type="button"
            @click="update(selected.filter((id) => id !== seat.id))"
          >
            {{ seat.id }}
            <X
              aria-hidden="true"
              class="size-3 text-zinc-500 dark:text-zinc-400 group-hover/chip:text-zinc-600 dark:group-hover/chip:text-zinc-300"
            />
          </motion.button>
        </AnimatePresence>
      </div>

      <div aria-live="polite" class="relative mt-2 min-h-4">
        <AnimatePresence :initial="false" mode="popLayout">
          <!-- orange-600 on white was 3.56:1 upstream; the stranded-seat and seat-limit hints read at orange-700. -->
          <motion.p
            v-if="message"
            :key="message"
            :animate="{ opacity: 1, y: 0 }"
            class="text-orange-700 text-xs dark:text-orange-400"
            :exit="{ opacity: 0, y: -4 }"
            :initial="{ opacity: 0, y: 4 }"
            :transition="{ duration: 0.18, ease: EASE_OUT }"
          >
            {{ message }}
          </motion.p>
        </AnimatePresence>
      </div>

      <button
        :class="cn(
          'mt-3 flex h-11 w-full items-center justify-between rounded-2xl px-4 font-medium text-sm outline-none transition-colors duration-150',
          'focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950',
          picked.length > 0
            ? 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white'
            : 'bg-zinc-100 text-zinc-400 dark:bg-zinc-900 dark:text-zinc-600',
        )"
        :disabled="picked.length === 0"
        type="button"
        @click="onContinue"
      >
        <span>{{ summary }}</span>
        <span class="tabular-nums">{{ picked.length > 0 ? `Continue · ${money(total)}` : '' }}</span>
      </button>
    </div>
  </div>
</template>
