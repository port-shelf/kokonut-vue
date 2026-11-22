<!--
  Spending Ring: a spending breakdown you spin like a dial; flick the ring and it settles with a category under the marker.
  Ported from Kokonut UI's spending-ring (https://kokonutui.com/docs/cards/spending-ring, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { SpendingCategory } from './spending'
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_CATEGORIES } from './defaults'
import { arc, C, GAP, PROJECT, R, SIZE, sliceAt, spansOf, springStep, STROKE, TAP_SLOP, wrap } from './spending'

export interface SpendingRingProps {
  title?: string
  categories?: SpendingCategory[]
  currency?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<SpendingRingProps>(), {
  title: 'October spending',
  categories: () => DEFAULT_CATEGORIES,
  currency: 'USD',
})

const selected = shallowRef(0)
const dragging = shallowRef(false)
const ringRef = useTemplateRef<SVGGElement>('ring')
let selectedNow = 0

const total = computed(() => props.categories.reduce((sum, c) => sum + c.amount, 0))
const spans = computed(() => spansOf(props.categories, total.value))

interface Drag {
  id: number
  angle: number
  time: number
  moved: number
  x: number
  y: number
}

// The ring turns so the selected slice sits under the marker at the top.
const sim = {
  a: -(spans.value[0]?.mid ?? 0),
  v: 0,
  target: -(spans.value[0]?.mid ?? 0),
  raf: 0,
  last: 0,
  // While a flick coasts, the readout follows whatever passes the marker.
  coast: false,
  drag: null as Drag | null,
}

// The ring's rotation is written straight to the group by the simulation, so
// it is never bound with `:transform` (a re-render would write the bound
// value back). This directive gives it its first angle once, on the server as
// an attribute and on the client when the element is created.
const vInitialRotate = {
  mounted(el: SVGGElement): void {
    el.setAttribute('transform', `rotate(${sim.a} ${C} ${C})`)
  },
  getSSRProps(): { transform: string } {
    return { transform: `rotate(${sim.a} ${C} ${C})` }
  },
}

const money = computed(() => new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: props.currency,
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
}))
// The legend rounds to whole units.
const wholeMoney = computed(() => new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: props.currency,
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
}))

function paint(): void {
  ringRef.value?.setAttribute('transform', `rotate(${sim.a.toFixed(3)} ${C} ${C})`)
}

/** Show whichever slice is under the marker right now. */
function track(): void {
  const index = sliceAt(spans.value, -sim.a)
  if (index !== selectedNow) {
    selectedNow = index
    selected.value = index
  }
}

function tick(now: number): void {
  const s = sim
  s.raf = 0
  if (s.drag) {
    return
  }
  const dt = s.last ? Math.min((now - s.last) / 1000, 1 / 30) : 1 / 60
  s.last = now
  const state = { a: s.a, v: s.v }
  const settled = springStep(state, s.target, dt)
  s.a = settled ? s.target : state.a
  s.v = settled ? 0 : state.v
  paint()
  if (s.coast) {
    track()
  }
  if (settled) {
    s.last = 0
    s.coast = false
  }
  else {
    s.raf = requestAnimationFrame(tick)
  }
}

/**
 * Turn the ring to a slice, the short way round from where it would come to
 * rest on its own (a flick keeps going the way it was thrown).
 */
function turnTo(index: number, rest = sim.a, coast = false): void {
  const s = sim
  const goal = -(spans.value[index]?.mid ?? 0)
  s.target = rest + wrap(goal - rest)
  s.coast = coast
  if (!coast) {
    selectedNow = index
    selected.value = index
  }
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    s.a = s.target
    s.v = 0
    s.coast = false
    paint()
    track()
    return
  }
  if (!s.raf) {
    s.last = 0
    s.raf = requestAnimationFrame(tick)
  }
}

// New data keeps the same slice under the marker. A re-render with the same
// numbers in a fresh array leaves a spin or drag in progress alone.
watch(spans, (next) => {
  const s = sim
  const index = Math.max(0, Math.min(selectedNow, next.length - 1))
  const goal = -(next[index]?.mid ?? 0)
  if (Math.abs(wrap(goal - s.target)) < 0.001) {
    return
  }
  s.a = goal
  s.target = goal
  s.v = 0
  selectedNow = index
  selected.value = index
  paint()
}, { flush: 'post' })

onBeforeUnmount(() => cancelAnimationFrame(sim.raf))

function pointerAngle(event: PointerEvent): number {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const x = event.clientX - rect.left - rect.width / 2
  const y = event.clientY - rect.top - rect.height / 2
  return (Math.atan2(x, -y) * 180) / Math.PI
}

function handlePointerDown(event: PointerEvent): void {
  const s = sim
  if (s.drag || (event.pointerType === 'mouse' && event.button !== 0)) {
    return
  }
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  cancelAnimationFrame(s.raf)
  s.raf = 0
  s.v = 0
  s.drag = {
    id: event.pointerId,
    angle: pointerAngle(event),
    time: event.timeStamp,
    moved: 0,
    x: event.clientX,
    y: event.clientY,
  }
}

function handlePointerMove(event: PointerEvent): void {
  const s = sim
  const drag = s.drag
  if (!drag || drag.id !== event.pointerId) {
    return
  }
  drag.moved = Math.max(
    drag.moved,
    Math.hypot(event.clientX - drag.x, event.clientY - drag.y),
  )
  if (drag.moved < TAP_SLOP) {
    return
  }
  const angle = pointerAngle(event)
  const delta = wrap(angle - drag.angle)
  const dt = Math.max((event.timeStamp - drag.time) / 1000, 1 / 240)
  s.a += delta
  // Smoothed angular speed, for the flick on release.
  s.v = s.v * 0.6 + (delta / dt) * 0.4
  drag.angle = angle
  drag.time = event.timeStamp
  dragging.value = true
  paint()
  track()
}

function release(event: PointerEvent): void {
  const s = sim
  const drag = s.drag
  if (!drag || drag.id !== event.pointerId) {
    return
  }
  s.drag = null
  dragging.value = false
  if (drag.moved < TAP_SLOP) {
    // A tap on the ring picks the slice under the finger; the middle is
    // only a readout.
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
    const r = Math.hypot(
      event.clientX - rect.left - rect.width / 2,
      event.clientY - rect.top - rect.height / 2,
    )
    if (r > ((R - STROKE) / SIZE) * rect.width) {
      turnTo(sliceAt(spans.value, pointerAngle(event) - s.a))
    }
    return
  }
  // A stale drag (held still before letting go) has no flick left in it.
  if (event.timeStamp - drag.time > 80) {
    s.v = 0
  }
  s.v = Math.max(-1440, Math.min(1440, s.v))
  const rest = s.a + s.v * PROJECT
  turnTo(sliceAt(spans.value, -rest), rest, true)
}

function handleKeyDown(event: KeyboardEvent): void {
  const count = props.categories.length
  if (count === 0) {
    return
  }
  const step: Record<string, number> = {
    ArrowRight: 1,
    ArrowDown: 1,
    ArrowLeft: -1,
    ArrowUp: -1,
  }
  let next: number | null = null
  if (event.key in step) {
    next = (selected.value + step[event.key] + count) % count
  }
  else if (event.key === 'Home') {
    next = 0
  }
  else if (event.key === 'End') {
    next = count - 1
  }
  if (next !== null) {
    event.preventDefault()
    turnTo(next)
  }
}

const current = computed(() => props.categories[selected.value])
const share = computed(() => (total.value && current.value ? (current.value.amount / total.value) * 100 : 0))
const change = computed(() => current.value?.change ?? 0)
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-sm rounded-3xl border border-zinc-200 bg-white p-5 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
      props.class,
    )"
  >
    <div class="flex items-baseline justify-between gap-4">
      <p class="text-sm text-zinc-500 dark:text-zinc-400">
        {{ title }}
      </p>
      <p class="font-medium text-sm tabular-nums">
        {{ money.format(total) }}
      </p>
    </div>

    <!-- eslint-disable-next-line vue-a11y/interactive-supports-focus -->
    <div
      aria-label="Spending by category. Use the arrow keys to turn the ring."
      :aria-valuemax="categories.length"
      :aria-valuemin="1"
      :aria-valuenow="selected + 1"
      :aria-valuetext="current ? `${current.name}, ${money.format(current.amount)}` : ''"
      :class="cn(
        'relative mx-auto mt-3 aspect-square w-full max-w-[240px] touch-none select-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-4 dark:focus-visible:ring-offset-zinc-950',
        dragging ? 'cursor-grabbing' : 'cursor-grab',
      )"
      role="slider"
      tabindex="0"
      @keydown="handleKeyDown"
      @lostpointercapture="release"
      @pointercancel="release"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="release"
    >
      <svg
        aria-hidden="true"
        class="absolute inset-0 size-full"
        :viewBox="`0 0 ${SIZE} ${SIZE}`"
      >
        <g ref="ring" v-initial-rotate>
          <path
            v-for="(span, i) in spans"
            :key="categories[i].name"
            :class="cn(
              'transition-[stroke-width,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
              categories[i].stroke,
              i !== selected && 'opacity-40 dark:opacity-50',
            )"
            :d="arc(span.from + GAP / 2, span.to - GAP / 2)"
            fill="none"
            :stroke-width="i === selected ? STROKE + 8 : STROKE"
          />
        </g>
        <!-- The marker the ring turns slices to. -->
        <path
          class="fill-zinc-900 dark:fill-zinc-100"
          :d="`M${C - 5} 2 L${C + 5} 2 L${C} 8 Z`"
        />
      </svg>

      <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <div
          :key="current?.name"
          class="starting:translate-y-1 starting:opacity-0 transition-[opacity,translate] duration-200 ease-out"
        >
          <p class="flex items-center justify-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            <span :class="cn('size-1.5 rounded-full', current?.dot)" />
            {{ current?.name }}
          </p>
          <p class="mt-0.5 font-semibold text-2xl tabular-nums tracking-tight">
            {{ current ? money.format(current.amount) : '' }}
          </p>
          <p class="mt-0.5 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
            {{ share.toFixed(0) }}% of total
          </p>
          <p
            :class="cn(
              'mt-0.5 text-xs tabular-nums',
              change > 0 && 'text-rose-600 dark:text-rose-400',
              change < 0 && 'text-emerald-700 dark:text-emerald-400',
              change === 0 && 'text-zinc-500 dark:text-zinc-400',
            )"
          >
            {{ change === 0
              ? 'Same as last month'
              : `${change > 0 ? '▲' : '▼'} ${Math.abs(change).toFixed(1)}% vs last month` }}
          </p>
        </div>
      </div>
    </div>

    <ul class="mt-4 grid grid-cols-2 gap-1">
      <li v-for="(category, i) in categories" :key="category.name">
        <button
          :aria-pressed="i === selected"
          :class="cn(
            'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs outline-none transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400',
            i === selected
              ? 'bg-zinc-100 dark:bg-zinc-900'
              : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900/60 dark:hover:text-zinc-100',
          )"
          type="button"
          @click="turnTo(i)"
        >
          <span
            aria-hidden="true"
            :class="cn('size-2 shrink-0 rounded-full', category.dot)"
          />
          <span class="min-w-0 flex-1 truncate">{{ category.name }}</span>
          <span class="tabular-nums">
            {{ wholeMoney.format(category.amount) }}
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>
