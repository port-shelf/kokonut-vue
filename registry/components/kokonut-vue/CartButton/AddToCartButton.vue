<!--
  Add To Cart Button: "Add +" that opens into a "− n +" stepper in place.
  Ported from the AddToCartButton in Kokonut UI's cart-button (https://kokonutui.com/docs/buttons/cart-button, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Plus } from '@lucide/vue'
import { AnimatePresence, motion, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import MinusGlyph from './MinusGlyph.vue'
import RollingText from './RollingText.vue'

export interface AddToCartButtonProps {
  /** Controlled quantity. Leave out to let the button keep its own. */
  quantity?: number
  defaultQuantity?: number
  /** Most of this item one order can hold. */
  max?: number
  /** Item name, used in the button labels for screen readers. */
  name?: string
  label?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<AddToCartButtonProps>(), {
  quantity: undefined,
  defaultQuantity: 0,
  max: 9,
  name: 'item',
  label: 'Add',
})

const emit = defineEmits<{
  /** Called with the new quantity whenever it changes. */
  'quantityChange': [quantity: number]
  /** Keeps `v-model:quantity` in sync. */
  'update:quantity': [quantity: number]
}>()

const EASE_OUT = [0.23, 1, 0.32, 1] as const
/** Pill widths: "Add +" at rest, "− n +" once something is in the cart. */
const WIDTH_CLOSED = 80
const WIDTH_OPEN = 108
/** Press and hold + or −: wait, then repeat faster and faster. */
const HOLD_DELAY = 380
const REPEAT_FIRST = 150
const REPEAT_FASTEST = 55
/** How long "Limit n per order" stays up. */
const LIMIT_FOR = 1600

const ownQuantity = ref(props.defaultQuantity)
const value = computed(() => props.quantity ?? ownQuantity.value)
const direction = ref(1)
const limitHits = ref(0)
const showLimit = ref(false)
const reduceMotionRef = useReducedMotion()
const reduceMotion = computed(() => Boolean(reduceMotionRef.value))

// The latest value, readable between renders so fast presses don't read a stale one.
let latest = value.value
watch(value, (next) => {
  latest = next
}, { flush: 'sync' })
let holdTimer: ReturnType<typeof setTimeout> | undefined
// A touch press waiting to turn out a tap, a hold, or the start of a scroll.
let touchDelta: number | null = null
let limitTimer: ReturnType<typeof setTimeout> | undefined
let focusNext: 'add' | 'plus' | null = null
const addRef = useTemplateRef<HTMLButtonElement>('add')
const plusRef = useTemplateRef<HTMLButtonElement>('plus')

const open = computed(() => value.value > 0)

function commit(next: number): void {
  const clamped = Math.min(props.max, Math.max(0, next))
  if (clamped === latest)
    return
  direction.value = clamped > latest ? 1 : -1
  latest = clamped
  if (props.quantity === undefined)
    ownQuantity.value = clamped
  emit('quantityChange', clamped)
  emit('update:quantity', clamped)
}

function hitLimit(): void {
  limitHits.value += 1
  showLimit.value = true
  clearTimeout(limitTimer)
  limitTimer = setTimeout(() => {
    showLimit.value = false
  }, LIMIT_FOR)
}

/** One step; returns false when the step can't happen. */
function step(delta: number): boolean {
  if (delta > 0 && latest >= props.max) {
    hitLimit()
    return false
  }
  // The last one out: hand focus back to "Add" if it was on −.
  if (delta < 0 && latest === 1)
    focusNext = 'add'
  commit(latest + delta)
  return true
}

function stopHold(): void {
  clearTimeout(holdTimer)
  touchDelta = null
}

// A touch that was neither cancelled by a scroll nor held long enough to
// repeat counts as one tap when the finger lifts.
function endPress(): void {
  const delta = touchDelta
  stopHold()
  if (delta !== null)
    step(delta)
}

function startHold(delta: number, event: PointerEvent): void {
  if (event.button !== 0)
    return
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  stopHold()
  let interval = REPEAT_FIRST
  const tick = (): void => {
    // A hold on − stops at one: emptying the line takes its own tap.
    if (delta < 0 && latest <= 1)
      return
    if (!step(delta))
      return
    interval = Math.max(REPEAT_FASTEST, interval * 0.82)
    holdTimer = setTimeout(tick, interval)
  }
  // In a list, a finger landing on + may be starting a scroll, so touch
  // waits for the lift (or the hold) instead of stepping on contact.
  if (event.pointerType === 'touch') {
    touchDelta = delta
    holdTimer = setTimeout(() => {
      touchDelta = null
      if (step(delta))
        holdTimer = setTimeout(tick, REPEAT_FIRST)
    }, HOLD_DELAY)
    return
  }
  if (!step(delta))
    return
  holdTimer = setTimeout(tick, HOLD_DELAY)
}

// Mouse presses step on pointerdown, touch on release; Enter and Space
// arrive as a click.
function keyStep(delta: number, event: MouseEvent): void {
  if (event.detail === 0)
    step(delta)
}

function add(): void {
  focusNext = 'plus'
  direction.value = 1
  commit(1)
}

watch(value, (current) => {
  if (focusNext === 'plus' && current > 0)
    plusRef.value?.focus()
  if (focusNext === 'add' && current === 0) {
    // After the press settles, or the browser drops focus on the removed −.
    requestAnimationFrame(() => addRef.value?.focus())
  }
  focusNext = null
  if (current === 0)
    clearTimeout(holdTimer)
}, { flush: 'post' })

onBeforeUnmount(() => {
  clearTimeout(holdTimer)
  clearTimeout(limitTimer)
})

const atMax = computed(() => value.value >= props.max)
const fade = computed(() => reduceMotion.value
  ? { duration: 0 }
  : { duration: 0.2, ease: EASE_OUT })
</script>

<template>
  <div :class="cn('relative inline-flex', props.class)">
    <AnimatePresence>
      <motion.span
        v-if="showLimit"
        :animate="{ opacity: 1, y: 0 }"
        class="pointer-events-none absolute right-0 bottom-full mb-2 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 font-medium text-[11px] text-white dark:bg-zinc-100 dark:text-zinc-900"
        :exit="{ opacity: 0, y: 2 }"
        :initial="{ opacity: 0, y: 4 }"
        role="status"
        :transition="fade"
      >
        Limit {{ max }} per order
      </motion.span>
    </AnimatePresence>

    <motion.div
      :animate="{ width: open ? WIDTH_OPEN : WIDTH_CLOSED }"
      :class="cn(
        'relative h-9 overflow-hidden rounded-full ring-1 transition-colors duration-200 motion-reduce:transition-none',
        open
          ? 'bg-zinc-900 text-white ring-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:ring-zinc-100'
          : 'bg-white text-zinc-900 shadow-xs ring-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-100 dark:ring-zinc-800 dark:hover:bg-zinc-800/70',
      )"
      :initial="false"
      :transition="{ ...fade, duration: reduceMotion ? 0 : 0.32 }"
    >
      <AnimatePresence :initial="false">
        <motion.span
          v-if="!open"
          key="label"
          :animate="{ opacity: 1, x: 0, filter: 'blur(0px)' }"
          aria-hidden="true"
          class="pointer-events-none absolute inset-y-0 left-3.5 z-10 flex items-center font-medium text-sm"
          :exit="{ opacity: 0, x: -6, filter: 'blur(2px)' }"
          :initial="{ opacity: 0, x: -6, filter: 'blur(2px)' }"
          :transition="fade"
        >
          {{ label }}
        </motion.span>
      </AnimatePresence>

      <fieldset v-if="open" class="contents">
        <legend class="sr-only">
          {{ `Quantity of ${name}` }}
        </legend>
        <motion.button
          :animate="{ opacity: 1, x: 0 }"
          :aria-label="value === 1 ? `Remove ${name}` : `One less ${name}`"
          class="absolute inset-y-0 left-0 flex w-9 items-center justify-center rounded-full outline-none transition-colors duration-150 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:ring-inset active:bg-white/20 dark:active:bg-black/10 dark:focus-visible:ring-black/50 dark:hover:bg-black/5"
          :initial="{ opacity: 0, x: 16 }"
          :transition="fade"
          type="button"
          @click="keyStep(-1, $event)"
          @lostpointercapture="stopHold"
          @pointercancel="stopHold"
          @pointerdown="startHold(-1, $event)"
          @pointerup="endPress"
        >
          <MinusGlyph :bin="value === 1" :reduce-motion="reduceMotion" />
        </motion.button>

        <motion.output
          :animate="{ opacity: 1, x: 0 }"
          aria-live="polite"
          class="absolute inset-y-0 right-9 left-9 flex items-center justify-center overflow-hidden font-semibold text-sm tabular-nums"
          :initial="{ opacity: 0, x: 12 }"
          :transition="fade"
        >
          <span class="sr-only">{{ `${value} ${name} in cart` }}</span>
          <motion.span
            :key="limitHits"
            :animate="limitHits > 0 && !reduceMotion ? { x: [0, -3, 3, -2, 2, 0] } : undefined"
            aria-hidden="true"
            class="flex"
            :transition="{ duration: 0.3, ease: 'easeOut' }"
          >
            <RollingText :direction="direction" :reduce-motion="reduceMotion" :text="String(value)" />
          </motion.span>
        </motion.output>

        <button
          ref="plus"
          :aria-disabled="atMax"
          :aria-label="`One more ${name}`"
          :class="cn(
            'absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-full outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:ring-inset dark:focus-visible:ring-black/50',
            atMax
              ? 'text-white/40 dark:text-zinc-900/35'
              : 'hover:bg-white/10 active:bg-white/20 dark:active:bg-black/10 dark:hover:bg-black/5',
          )"
          type="button"
          @click="keyStep(1, $event)"
          @lostpointercapture="stopHold"
          @pointercancel="stopHold"
          @pointerdown="startHold(1, $event)"
          @pointerup="endPress"
        >
          <Plus aria-hidden="true" class="size-4" />
        </button>
      </fieldset>
      <button
        v-else
        ref="add"
        :aria-label="`${label} ${name} to cart`"
        class="absolute inset-0 flex items-center justify-end rounded-full outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/50 focus-visible:ring-inset dark:focus-visible:ring-white/40"
        type="button"
        @click="add"
      >
        <span class="flex w-9 items-center justify-center">
          <Plus aria-hidden="true" class="size-4" />
        </span>
      </button>
    </motion.div>
  </div>
</template>
