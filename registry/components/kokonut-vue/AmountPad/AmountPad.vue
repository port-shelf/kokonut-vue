<!--
  Amount Pad: a keypad for sending money. Digits spring into place, commas slide them along, and the amount shrinks to fit as it grows.
  Ported from Kokonut UI's amount-pad (https://kokonutui.com/docs/inputs/amount-pad, MIT).
-->
<script setup lang="ts">
import type { ComponentPublicInstance, HTMLAttributes } from 'vue'
import type { Char } from './amount'
import { ArrowUp, Check, Delete } from '@lucide/vue'
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DIGIT, EASE_OUT, KEY_LABELS, KEYS, layout, money, toNumber, typeKey } from './amount'

export interface AmountPadProps {
  /** Who the money goes to. */
  recipient?: { name: string, handle?: string }
  /** Currency sign drawn before the amount. */
  currency?: string
  /** Largest amount allowed in one go. */
  max?: number
  /** Shown under the amount until you hit the cap. */
  balance?: number
  /** One-tap amounts. */
  presets?: number[]
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<AmountPadProps>(), {
  recipient: () => ({ name: 'Maya Chen', handle: '@maya' }),
  currency: '$',
  max: 2500,
  balance: 3204.18,
  presets: () => [20, 50, 100],
})

const emit = defineEmits<{
  /** Called with the amount when Send is pressed. */
  send: [amount: number]
}>()

const chars = ref<Char[]>([])
const capped = ref(false)
const sent = ref<number | null>(null)
const reduceMotion = useReducedMotion()

let nextId = 1
const frameRef = useTemplateRef<HTMLDivElement>('frame')
const amountRef = useTemplateRef<ComponentPublicInstance>('amount')
let capTimer: ReturnType<typeof setTimeout> | undefined
let sentTimer: ReturnType<typeof setTimeout> | undefined
const fit = useMotionValue(1)
const shakeX = useMotionValue(0)

const value = computed(() => toNumber(chars.value))
const empty = computed(() => chars.value.length === 0)

onBeforeUnmount(() => {
  clearTimeout(capTimer)
  clearTimeout(sentTimer)
})

// The amount shrinks to stay on one line as it grows, and grows back as
// digits are deleted.
function fitAmount(): (() => void) | undefined {
  const frame = frameRef.value
  const amount = amountRef.value?.$el as HTMLElement | undefined
  if (!(frame && amount)) {
    return
  }
  const reduced = reduceMotion.value
  const measure = () => {
    const target = Math.min(1, frame.clientWidth / amount.scrollWidth)
    animate(
      fit,
      target,
      reduced
        ? { duration: 0 }
        : { type: 'spring', stiffness: 380, damping: 34 },
    )
  }
  measure()
  const observer = new ResizeObserver(measure)
  observer.observe(frame)
  observer.observe(amount)
  return () => observer.disconnect()
}

let stopFit: (() => void) | undefined
onMounted(() => {
  stopFit = fitAmount()
})
watch(reduceMotion, () => {
  stopFit?.()
  stopFit = fitAmount()
}, { flush: 'post' })
onBeforeUnmount(() => stopFit?.())

function refuse(showCap: boolean): void {
  if (showCap) {
    capped.value = true
    clearTimeout(capTimer)
    capTimer = setTimeout(() => {
      capped.value = false
    }, 1800)
  }
  if (!reduceMotion.value) {
    animate(shakeX, [0, -10, 9, -6, 4, 0], {
      duration: 0.36,
      ease: 'easeOut',
    })
  }
}

function make(char: string): Char {
  const id = nextId
  nextId += 1
  return { id, char }
}

// Touching the pad after a send keeps what you type: the pending reset
// would otherwise wipe it.
function clearSent(): void {
  clearTimeout(sentTimer)
  sent.value = null
}

function press(key: string): void {
  clearSent()
  if (key === 'back') {
    chars.value = chars.value.slice(0, -1)
    capped.value = false
    return
  }

  const next = typeKey(chars.value, key, make)
  if (!next) {
    refuse(false)
  }
  else if (toNumber(next) > props.max) {
    refuse(true)
  }
  else {
    chars.value = next
  }
}

function preset(amount: number): void {
  clearSent()
  capped.value = false
  chars.value = [...String(Math.min(amount, props.max))].map(char => make(char))
}

function send(): void {
  if (sent.value !== null) {
    return
  }
  if (empty.value || value.value <= 0) {
    refuse(false)
    return
  }
  emit('send', value.value)
  sent.value = value.value
  clearTimeout(sentTimer)
  sentTimer = setTimeout(() => {
    chars.value = []
    sent.value = null
  }, 1600)
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.metaKey || event.ctrlKey || event.altKey) {
    return
  }
  let key: string | null = null
  if (DIGIT.test(event.key) || event.key === '.') {
    key = event.key
  }
  else if (event.key === ',') {
    key = '.'
  }
  else if (event.key === 'Backspace') {
    key = 'back'
  }
  // Enter is left alone: on a focused key or Send it already clicks it.
  if (key) {
    event.preventDefault()
    press(key)
  }
}

const glyphs = computed(() => layout(chars.value))
const sendTone = computed(() => {
  if (sent.value !== null) {
    return 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950'
  }
  if (empty.value) {
    return 'bg-zinc-100 text-zinc-400 dark:bg-zinc-900 dark:text-zinc-600'
  }
  return 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white'
})
const digitIn = computed(() => reduceMotion.value
  ? { duration: 0 }
  : { type: 'spring' as const, stiffness: 520, damping: 30, mass: 0.8 })
const slide = computed(() => reduceMotion.value
  ? { duration: 0 }
  : { type: 'spring' as const, stiffness: 500, damping: 40 })

const initials = computed(() => props.recipient.name
  .split(' ')
  .map(part => part[0])
  .join('')
  .slice(0, 2))
</script>

<template>
  <!-- eslint-disable vue-a11y/no-static-element-interactions, vue-a11y/no-noninteractive-element-interactions -- typing anywhere in the pad goes to the amount; the keys themselves are buttons. -->
  <div
    :class="cn(
      'flex w-full max-w-xs flex-col rounded-3xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950',
      props.class,
    )"
    @keydown="onKeyDown"
  >
    <!-- eslint-enable vue-a11y/no-static-element-interactions, vue-a11y/no-noninteractive-element-interactions -->
    <div class="flex items-center gap-3">
      <span class="flex size-9 items-center justify-center rounded-full bg-orange-100 font-medium text-orange-700 text-xs dark:bg-orange-500/15 dark:text-orange-300">
        {{ initials }}
      </span>
      <div class="min-w-0 leading-tight">
        <p class="text-xs text-zinc-500 dark:text-zinc-400">
          Send to
        </p>
        <p class="truncate font-medium text-sm text-zinc-900 dark:text-zinc-100">
          {{ recipient.name }}<span v-if="recipient.handle" class="ml-1.5 font-normal text-zinc-500 dark:text-zinc-400">{{ recipient.handle }}</span>
        </p>
      </div>
    </div>

    <div
      ref="frame"
      class="mt-6 flex h-20 items-center justify-center"
    >
      <!-- eslint-disable-next-line vue-a11y/form-control-has-label -- <output> is a live region here, not a form control -->
      <output aria-live="polite" class="sr-only">{{ money(value, currency) }}</output>
      <motion.div
        ref="amount"
        aria-hidden="true"
        class="flex origin-center items-baseline whitespace-nowrap font-semibold text-[56px] text-zinc-900 tabular-nums leading-none tracking-tight dark:text-zinc-50"
        :style="{ scale: fit, x: shakeX }"
      >
        <!-- Currency sign, placeholder, separators and ghost zeros all sit at zinc-500 / dark zinc-400: upstream's zinc-300/400 (zinc-700/500 dark) fell under 4.5:1. -->
        <span class="mr-0.5 text-zinc-500 dark:text-zinc-500">{{ currency }}</span>
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.span
            v-if="empty"
            key="placeholder"
            :animate="{ opacity: 1 }"
            class="text-zinc-500 dark:text-zinc-500"
            :exit="{ opacity: 0, transition: { duration: 0.08 } }"
            :initial="{ opacity: 0 }"
            :transition="{ duration: 0.15 }"
          >
            0
          </motion.span>
          <motion.span
            v-for="glyph in glyphs"
            :key="glyph.key"
            :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
            :class="cn(
              'inline-block',
              glyph.kind === 'ghost' && 'text-zinc-500 dark:text-zinc-500',
              glyph.kind === 'sep' && 'text-zinc-500 dark:text-zinc-500',
            )"
            :exit="{
              opacity: 0,
              y: 18,
              filter: 'blur(2px)',
              transition: { duration: 0.14, ease: EASE_OUT },
            }"
            :initial="{ opacity: 0, y: -22, filter: 'blur(2px)' }"
            layout="position"
            :transition="{
              default: digitIn,
              layout: slide,
              filter: { duration: 0.16 },
            }"
          >
            {{ glyph.char }}
          </motion.span>
        </AnimatePresence>
      </motion.div>
    </div>

    <div class="relative h-5 text-center text-xs">
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.p
          :key="capped ? 'cap' : 'balance'"
          :animate="{ opacity: 1, y: 0 }"
          :class="cn(
            capped
              ? 'text-red-600 dark:text-red-400'
              : 'text-zinc-500 dark:text-zinc-400',
          )"
          :exit="{ opacity: 0, y: -6 }"
          :initial="{ opacity: 0, y: 6 }"
          :transition="{ duration: 0.18, ease: EASE_OUT }"
        >
          {{ capped
            ? `Up to ${money(max, currency)} per transfer`
            : `Balance ${currency}${balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}` }}
        </motion.p>
      </AnimatePresence>
    </div>

    <div class="mt-4 flex justify-center gap-2">
      <button
        v-for="amount in presets"
        :key="amount"
        class="h-8 rounded-full border border-zinc-200 px-3 font-medium text-xs text-zinc-700 tabular-nums transition-colors duration-150 hover:bg-zinc-50 active:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:active:bg-zinc-800 dark:hover:bg-zinc-900"
        type="button"
        @click="preset(amount)"
      >
        {{ money(amount, currency) }}
      </button>
    </div>

    <div class="mt-4 grid grid-cols-3 gap-1">
      <button
        v-for="key in KEYS"
        :key="key"
        :aria-label="KEY_LABELS[key] ?? key"
        :class="cn(
          'flex h-14 items-center justify-center rounded-2xl font-medium text-2xl text-zinc-900 tabular-nums outline-none',
          'transition-colors duration-100 ease-out hover:bg-zinc-50 active:bg-zinc-100 active:duration-0',
          'focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:text-zinc-100 dark:active:bg-zinc-800 dark:hover:bg-zinc-900',
        )"
        type="button"
        @click="press(key)"
      >
        <Delete
          v-if="key === 'back'"
          aria-hidden="true"
          class="size-6 text-zinc-500"
          :stroke-width="1.75"
        />
        <template v-else>
          {{ key }}
        </template>
      </button>
    </div>

    <button
      :aria-disabled="empty"
      :class="cn(
        'relative mt-3 flex h-12 items-center justify-center gap-2 overflow-hidden rounded-2xl font-medium text-sm outline-none',
        'transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950',
        sendTone,
      )"
      type="button"
      @click="send"
    >
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.span
          :key="sent === null ? 'send' : 'sent'"
          :animate="{ opacity: 1, y: 0 }"
          class="inline-flex items-center gap-2"
          :exit="{ opacity: 0, y: -10 }"
          :initial="{ opacity: 0, y: 10 }"
          :transition="{ duration: 0.2, ease: EASE_OUT }"
        >
          <template v-if="sent === null">
            <ArrowUp aria-hidden="true" class="size-4" />
            {{ empty ? 'Enter an amount' : `Send ${money(value, currency)}` }}
          </template>
          <template v-else>
            <Check aria-hidden="true" class="size-4" :stroke-width="2.5" />
            Sent {{ money(sent, currency) }}
          </template>
        </motion.span>
      </AnimatePresence>
    </button>
  </div>
</template>
