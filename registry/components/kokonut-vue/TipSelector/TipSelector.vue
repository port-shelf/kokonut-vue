<!--
  Tip Selector: a tip picker for checkout, set on a tape you drag. Flick it and it coasts to a whole percent; the ticks you've passed fill in, the tip and total roll, and Round up picks the tip that makes the total a whole amount.
  Ported from Kokonut UI's tip-selector (https://kokonutui.com/docs/inputs/tip-selector, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Check, Heart } from '@lucide/vue'
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from 'motion-v'
import { computed, ref } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Rolling from './Rolling.vue'
import Ticks from './Ticks.vue'
import { clamp, EASE_OUT, fmt, round2, rubber, SETTLE, TICK } from './tip'

export interface TipSelectorProps {
  /** The order before the tip. */
  subtotal?: number
  /** Who the tip goes to. */
  recipient?: { name: string, note?: string }
  /** Marked on the tape and offered as shortcuts, in percent. */
  percents?: number[]
  /** Where the tape starts. */
  defaultPercent?: number
  /** The far end of the tape, in percent. */
  max?: number
  /** Currency sign drawn before every amount. */
  currency?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<TipSelectorProps>(), {
  subtotal: 42.6,
  recipient: () => ({ name: 'Sam', note: 'Your courier · 6 min early' }),
  percents: () => [15, 18, 20],
  defaultPercent: 18,
  max: 30,
  currency: '$',
})

const emit = defineEmits<{
  /** Called with the tip amount whenever it changes. */
  change: [tip: number]
  /** Called with the total when Place order is pressed. */
  pay: [total: number]
}>()

const percent = ref(props.defaultPercent)
// Round up sets the tip itself, so the total lands on a whole amount.
const exactTip = ref<number | null>(null)
const dragging = ref(false)
const paid = ref(false)
const reduceMotion = useReducedMotion()

const position = useMotionValue(props.defaultPercent)
const x = useTransform(position, v => -v * TICK)
const filled = useTransform(
  position,
  v => `inset(0px ${(props.max - clamp(v, 0, props.max)) * TICK}px 0px -2px)`,
)
let drag = { x: 0, from: 0, v: 0, t: 0, lastX: 0 }

const tip = computed(() => exactTip.value ?? round2((props.subtotal * percent.value) / 100))
const total = computed(() => round2(props.subtotal + tip.value))
const roundTip = computed(() => round2(Math.floor(props.subtotal + tip.value) + 1 - props.subtotal))
const labels = computed(() => [...new Set([0, ...props.percents, props.max])])

function commit(next: number, exact: number | null = null): void {
  percent.value = next
  exactTip.value = exact
  paid.value = false
  emit('change', exact ?? round2((props.subtotal * next) / 100))
}

function glide(target: number, exact: number | null = null): void {
  commit(Math.round(target), exact)
  if (reduceMotion.value) {
    position.set(target)
    return
  }
  animate(position, target, SETTLE)
}

function onDown(event: PointerEvent): void {
  if (event.button !== 0) {
    return
  }
  position.stop()
  const tape = event.currentTarget as HTMLElement
  tape.setPointerCapture(event.pointerId)
  drag = {
    x: event.clientX,
    from: position.get(),
    v: 0,
    t: event.timeStamp,
    lastX: event.clientX,
  }
  dragging.value = true
}

function onMove(event: PointerEvent): void {
  if (!dragging.value) {
    return
  }
  const d = drag
  const dt = Math.max(1, event.timeStamp - d.t)
  d.v = d.v * 0.6 + ((event.clientX - d.lastX) / dt) * 0.4
  d.t = event.timeStamp
  d.lastX = event.clientX
  const raw = d.from - (event.clientX - d.x) / TICK
  position.set(rubber(raw, props.max))
  const next = clamp(Math.round(raw), 0, props.max)
  if (next !== percent.value || exactTip.value !== null) {
    commit(next)
  }
}

function onUp(): void {
  if (!dragging.value) {
    return
  }
  dragging.value = false
  // Carry the flick a little way, then settle on a whole percent.
  const coast = (-drag.v * 160) / TICK
  glide(clamp(Math.round(position.get() + coast), 0, props.max))
}

function pay(): void {
  if (paid.value) {
    return
  }
  emit('pay', total.value)
  paid.value = true
}
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-sm rounded-3xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950',
      props.class,
    )"
  >
    <div class="flex items-center gap-3">
      <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-orange-100 font-medium text-orange-700 text-xs dark:bg-orange-500/15 dark:text-orange-300">
        {{ recipient.name.slice(0, 1) }}
      </span>
      <div class="min-w-0 flex-1 leading-tight">
        <p class="truncate font-medium text-sm text-zinc-900 dark:text-zinc-100">
          Tip {{ recipient.name }}
        </p>
        <p v-if="recipient.note" class="truncate text-xs text-zinc-500 dark:text-zinc-400">
          {{ recipient.note }}
        </p>
      </div>
    </div>

    <div class="mt-5 flex flex-col items-center">
      <Rolling
        class="font-semibold text-4xl text-zinc-900 tracking-tight dark:text-zinc-50"
        :currency="currency"
        :reduce-motion="reduceMotion"
        :value="tip"
      />
      <p class="mt-1 h-4 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
        {{ tip === 0
          ? 'No tip'
          : `${exactTip === null ? percent : ((tip / subtotal) * 100).toFixed(1)}% of ${fmt(subtotal, currency)}` }}
      </p>
    </div>

    <!-- The tape. A range input underneath keeps it on the keyboard. -->
    <div class="mt-4 rounded-2xl has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-zinc-500 dark:has-[:focus-visible]:ring-zinc-400">
      <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -- the range input inside is the keyboard and screen reader control; the tape only adds dragging -->
      <div
        :class="cn(
          'relative h-20 touch-none select-none overflow-hidden rounded-2xl text-zinc-300 outline-none dark:text-zinc-700',
          dragging ? 'cursor-grabbing' : 'cursor-grab',
        )"
        :style="{
          maskImage: 'linear-gradient(to right, transparent, black 22%, black 78%, transparent)',
        }"
        @pointercancel="onUp"
        @pointerdown="onDown"
        @pointermove="onMove"
        @pointerup="onUp"
      >
        <input
          :aria-label="`Tip for ${recipient.name}, in percent`"
          :aria-valuetext="`${percent}%, ${fmt(tip, currency)}`"
          class="sr-only"
          :max="max"
          min="0"
          step="1"
          type="range"
          :value="percent"
          @input="glide(Number(($event.target as HTMLInputElement).value))"
        >
        <motion.div
          aria-hidden="true"
          class="absolute inset-y-0 left-1/2"
          :style="{ x, width: max * TICK }"
        >
          <Ticks :max="max" :percents="percents" />
          <motion.div
            class="absolute inset-0 text-zinc-900 dark:text-zinc-100"
            :style="{ clipPath: filled }"
          >
            <Ticks :max="max" :percents="percents" />
          </motion.div>
          <!-- Zinc-500 / dark zinc-400 (upstream: zinc-400 / dark zinc-500, under 4.5:1 at 10px). -->
          <span
            v-for="p in labels"
            :key="p"
            :class="cn(
              'absolute bottom-2 -translate-x-1/2 text-[10px] tabular-nums',
              p === percent
                ? 'text-zinc-900 dark:text-zinc-100'
                : 'text-zinc-500 dark:text-zinc-400',
            )"
            :style="{ left: `${p * TICK}px` }"
          >{{ p }}%</span>
        </motion.div>
        <!-- The needle. -->
        <span class="pointer-events-none absolute top-3 bottom-7 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-orange-600 dark:bg-orange-500" />
      </div>
    </div>

    <div class="mt-3 grid grid-cols-4 gap-1.5">
      <button
        v-for="p in percents"
        :key="p"
        :aria-pressed="exactTip === null && percent === p"
        :class="cn(
          'h-8 rounded-full font-medium text-xs tabular-nums outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400',
          exactTip === null && percent === p
            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
            : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800',
        )"
        type="button"
        @click="glide(p)"
      >
        {{ p }}%
      </button>
      <button
        :aria-pressed="exactTip !== null"
        :class="cn(
          'h-8 rounded-full font-medium text-xs outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400',
          exactTip === null
            ? 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            : 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900',
        )"
        :title="`Round the total up to ${fmt(subtotal + roundTip, currency)}`"
        type="button"
        @click="glide((roundTip / subtotal) * 100, roundTip)"
      >
        Round up
      </button>
    </div>

    <dl class="mt-5 space-y-1.5 border-zinc-100 border-t pt-4 text-sm dark:border-zinc-900">
      <div class="flex justify-between text-zinc-500 dark:text-zinc-400">
        <dt>Subtotal</dt>
        <dd class="tabular-nums">
          {{ fmt(subtotal, currency) }}
        </dd>
      </div>
      <div class="flex justify-between text-zinc-500 dark:text-zinc-400">
        <dt class="flex items-center gap-1.5">
          Tip
          <Heart
            aria-hidden="true"
            class="size-3 text-rose-500"
            fill="currentColor"
          />
          <span class="text-xs">all to {{ recipient.name }}</span>
        </dt>
        <dd class="tabular-nums">
          {{ fmt(tip, currency) }}
        </dd>
      </div>
      <div class="flex items-baseline justify-between pt-1 text-zinc-900 dark:text-zinc-50">
        <dt class="font-medium">
          Total
        </dt>
        <dd>
          <Rolling
            class="font-semibold text-xl tracking-tight"
            :currency="currency"
            :reduce-motion="reduceMotion"
            :value="total"
          />
        </dd>
      </div>
    </dl>

    <button
      :class="cn(
        'mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl font-medium text-sm outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950',
        paid
          ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950'
          : 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white',
      )"
      type="button"
      @click="pay"
    >
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.span
          :key="paid ? 'paid' : 'pay'"
          :animate="{ opacity: 1, y: 0 }"
          class="inline-flex items-center gap-2"
          :exit="{ opacity: 0, y: -8 }"
          :initial="{ opacity: 0, y: 8 }"
          :transition="{ duration: reduceMotion ? 0 : 0.18, ease: EASE_OUT }"
        >
          <template v-if="paid">
            <Check aria-hidden="true" class="size-4" :stroke-width="2.5" />
            Paid, thank you
          </template>
          <template v-else>
            Place order
          </template>
        </motion.span>
      </AnimatePresence>
    </button>
  </div>
</template>
