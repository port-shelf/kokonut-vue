<!--
  Card Field: a one-row card input for checkout. The number groups the way the brand prints it, then slides to its last four to make room for expiry and CVC.
  Ported from Kokonut UI's card-field (https://kokonutui.com/docs/inputs/card-field, MIT).
-->
<script setup lang="ts">
import type { ComponentPublicInstance, HTMLAttributes } from 'vue'
import type { CardDetails } from './card'
import { Check, Lock } from '@lucide/vue'
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion } from 'motion-v'
import { computed, nextTick, onBeforeUnmount, ref, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import BrandMark from './BrandMark.vue'
import { BRAND_NAMES, EASE_OUT, expiryProblem, formatExpiry, ghostsFor, groupsOf, lengthOf, luhn, nextExpiry, NOT_DIGIT, PAY_TONES, playSteps, rowTone, specFor, stepsBack, TEST_CARD } from './card'

export interface CardFieldProps {
  /** What the button charges. */
  amount?: number
  /** Currency sign drawn before the amount. */
  currency?: string
  /** Charge the card. Return a promise and the button waits for it. */
  onPay?: (card: CardDetails) => Promise<void> | void
  /** Shows a "Use test card" link that types 4242… in for you. */
  testMode?: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<CardFieldProps>(), {
  amount: 48,
  currency: '$',
  testMode: true,
})

const number = ref('')
const expiry = ref('')
const cvc = ref('')
const editingNumber = ref(true)
const focus = ref<'number' | 'expiry' | 'cvc' | null>(null)
const numberError = ref(false)
const status = ref<'idle' | 'paying' | 'paid'>('idle')
const shift = ref(0)
const reduceMotion = useReducedMotion()
const shakeX = useMotionValue(0)

const numberRef = useTemplateRef<HTMLInputElement>('numberInput')
const expiryRef = useTemplateRef<HTMLInputElement>('expiryInput')
const cvcRef = useTemplateRef<HTMLInputElement>('cvcInput')
const mirrorRef = useTemplateRef<ComponentPublicInstance>('mirror')
let caret: number | null = null
let fillTimer: ReturnType<typeof setTimeout> | undefined
let resetTimer: ReturnType<typeof setTimeout> | undefined
const id = useId()
const numberId = `${id}-number`
const hintId = `${id}-hint`

const spec = computed(() => specFor(number.value))
const full = computed(() => lengthOf(spec.value))
const numberDone = computed(() => number.value.length === full.value && luhn(number.value))
const collapsed = computed(() => numberDone.value && !editingNumber.value)
const groups = computed(() => groupsOf(number.value, spec.value))
const expiryError = computed(() => expiryProblem(expiry.value))
const expiryDone = computed(() => expiry.value.length === 4 && !expiryError.value)
const cvcDone = computed(() => cvc.value.length === spec.value.cvc)
const ready = computed(() => numberDone.value && expiryDone.value && cvcDone.value)
const error = computed(() => numberError.value
  ? 'That card number doesn\'t look right'
  : expiryError.value)
const ghost = computed(() => ghostsFor(spec.value, number.value.length))

onBeforeUnmount(() => {
  clearTimeout(fillTimer)
  clearTimeout(resetTimer)
})

// A controlled input in React puts its value back when a keystroke changes
// nothing; Vue only patches the DOM when the state moved, so do it by hand.
// Also keeps the caret next to the digit it was after, across the spaces
// that formatting adds and removes.
async function settleInput(input: HTMLInputElement | null, expected: () => string): Promise<void> {
  await nextTick()
  if (input && input.value !== expected()) {
    input.value = expected()
  }
  const want = caret
  caret = null
  if (input !== numberRef.value || want === null || !input) {
    return
  }
  // Setting a selection on a field that isn't focused can pull focus to it.
  if (document.activeElement !== input) {
    return
  }
  let seen = 0
  let at = 0
  const value = input.value
  while (at < value.length && seen < want) {
    if (value[at] !== ' ') {
      seen += 1
    }
    at += 1
  }
  input.setSelectionRange(at, at)
}

// How far to slide the number so only its last group shows.
watch([collapsed, () => groups.value.length], () => {
  if (!collapsed.value) {
    shift.value = 0
    return
  }
  const last = mirrorRef.value?.$el.children[groups.value.length - 1] as HTMLElement | undefined
  shift.value = last ? last.offsetLeft : 0
}, { flush: 'post' })

function collapse(): void {
  editingNumber.value = false
  requestAnimationFrame(() => expiryRef.value?.focus())
}

// Editing after a payment keeps the new input: the pending reset would
// otherwise wipe it.
function touch(): void {
  clearTimeout(resetTimer)
  status.value = status.value === 'paying' ? status.value : 'idle'
}

function writeNumber(digits: string, caretDigits: number | null): void {
  const nextSpec = specFor(digits)
  const clipped = digits.slice(0, lengthOf(nextSpec))
  caret = caretDigits
  number.value = clipped
  // A code typed for Amex is one digit too long for the other brands.
  cvc.value = cvc.value.slice(0, nextSpec.cvc)
  touch()
  const complete = clipped.length === lengthOf(nextSpec)
  const bad = complete && !luhn(clipped)
  numberError.value = bad
  if (bad && !reduceMotion.value) {
    animate(shakeX, [0, -8, 7, -4, 2, 0], {
      duration: 0.36,
      ease: 'easeOut',
    })
  }
  else if (complete && !bad) {
    collapse()
  }
  settleInput(numberRef.value, () => groups.value.join(' '))
}

function onNumber(event: Event): void {
  const target = event.target as HTMLInputElement
  const raw = target.value
  const at = target.selectionStart ?? raw.length
  const before = raw.slice(0, at).replace(NOT_DIGIT, '').length
  writeNumber(raw.replace(NOT_DIGIT, ''), before)
}

function onExpiry(event: Event): void {
  const target = event.target as HTMLInputElement
  const digits = nextExpiry(expiry.value, target.value, (event as InputEvent).inputType)
  expiry.value = digits
  touch()
  if (digits.length === 4 && !expiryProblem(digits)) {
    cvcRef.value?.focus()
  }
  settleInput(target, () => formatExpiry(expiry.value))
}

function onCvc(event: Event): void {
  const target = event.target as HTMLInputElement
  cvc.value = target.value.replace(NOT_DIGIT, '').slice(0, spec.value.cvc)
  touch()
  settleInput(target, () => cvc.value)
}

function editNumber(): void {
  editingNumber.value = true
  requestAnimationFrame(() => {
    const input = numberRef.value
    if (input) {
      input.focus()
      input.setSelectionRange(input.value.length, input.value.length)
    }
  })
}

function onNumberKey(event: KeyboardEvent): void {
  // Tab from a finished number lands in expiry, not past the row.
  if (event.key === 'Tab' && !event.shiftKey && numberDone.value) {
    event.preventDefault()
    collapse()
  }
}

function onExpiryKey(event: KeyboardEvent): void {
  if (stepsBack(event, expiry.value)) {
    event.preventDefault()
    editNumber()
  }
}

function onCvcKey(event: KeyboardEvent): void {
  if (stepsBack(event, cvc.value)) {
    event.preventDefault()
    const target = expiryRef.value
    target?.focus()
    target?.setSelectionRange(target.value.length, target.value.length)
  }
  if (event.key === 'Enter' && ready.value) {
    pay()
  }
}

function onNumberBlur(): void {
  focus.value = null
  if (numberDone.value) {
    editingNumber.value = false
  }
}

function onNumberFocus(): void {
  focus.value = 'number'
  editingNumber.value = true
}

// Types the test card in like a person would, so you see the brand land
// and the number slide away.
function fillTestCard(): void {
  clearTimeout(fillTimer)
  expiry.value = ''
  cvc.value = ''
  editingNumber.value = true
  numberRef.value?.focus()
  const year = String((new Date().getFullYear() + 3) % 100).padStart(2, '0')
  const steps = [
    ...[...TEST_CARD].map(
      (_, i) => () => writeNumber(TEST_CARD.slice(0, i + 1), i + 1),
    ),
    () => {
      expiry.value = '1'
    },
    () => {
      expiry.value = '12'
    },
    () => {
      expiry.value = `12${year[0]}`
    },
    () => {
      expiry.value = `12${year}`
      cvcRef.value?.focus()
    },
    () => {
      cvc.value = '1'
    },
    () => {
      cvc.value = '12'
    },
    () => {
      cvc.value = '123'
    },
  ]
  playSteps(steps, (timer) => {
    fillTimer = timer
  }, TEST_CARD.length - 1)
}

async function pay(): Promise<void> {
  if (!ready.value || status.value !== 'idle') {
    return
  }
  status.value = 'paying'
  const details: CardDetails = {
    brand: spec.value.brand,
    last4: number.value.slice(-4),
    expiry: `${expiry.value.slice(0, 2)}/${expiry.value.slice(2)}`,
  }
  try {
    await (props.onPay?.(details)
      ?? new Promise(resolve => setTimeout(resolve, 1100)))
  }
  catch {
    // A declined charge leaves the card as typed, ready to try again.
    status.value = 'idle'
    return
  }
  status.value = 'paid'
  clearTimeout(resetTimer)
  resetTimer = setTimeout(() => {
    number.value = ''
    expiry.value = ''
    cvc.value = ''
    editingNumber.value = true
    status.value = 'idle'
  }, 2400)
}

const slide = computed(() => reduceMotion.value
  ? { duration: 0 }
  : { type: 'spring' as const, duration: 0.45, bounce: 0 })
const fade = computed(() => ({ duration: reduceMotion.value ? 0 : 0.2, ease: EASE_OUT }))
const money = computed(() => `${props.currency}${props.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`)
const hint = computed(() => {
  if (error.value) {
    return { key: error.value, text: error.value }
  }
  if (focus.value === 'cvc') {
    return {
      key: 'cvc',
      text: `${spec.value.cvc} digits, ${spec.value.brand === 'amex' ? 'on the front' : 'on the back'} of your card`,
    }
  }
  return { key: 'secure', text: null }
})
const payTone = computed(() => status.value === 'paid'
  ? PAY_TONES.paid
  : (ready.value ? PAY_TONES.ready : PAY_TONES.off))
const announcement = computed(() => {
  if (status.value === 'paying') {
    return 'Processing payment'
  }
  return status.value === 'paid' ? `Paid ${money.value}` : ''
})
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-sm rounded-3xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950',
      props.class,
    )"
  >
    <div class="flex items-baseline justify-between">
      <!-- eslint-disable-next-line vue-a11y/label-has-for -- the id is generated per instance -->
      <label
        class="font-medium text-sm text-zinc-900 dark:text-zinc-100"
        :for="numberId"
      >
        Card
      </label>
      <button
        v-if="testMode"
        class="rounded text-xs text-zinc-500 underline decoration-zinc-300 underline-offset-2 outline-none transition-colors duration-150 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:text-zinc-400 dark:decoration-zinc-700 dark:hover:text-zinc-100"
        type="button"
        @click="fillTestCard"
      >
        Use test card
      </button>
    </div>

    <motion.div
      :class="cn(
        'mt-2 flex h-12 items-center gap-3 rounded-xl border bg-white px-3 transition-[border-color,box-shadow] duration-150 dark:bg-zinc-950',
        rowTone(Boolean(error), focus !== null),
      )"
      :style="{ x: shakeX }"
    >
      <span class="relative flex h-5 w-8 shrink-0 items-center justify-center">
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.span
            :key="focus === 'cvc' ? `back-${spec.brand}` : spec.brand"
            :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
            class="absolute inset-0 flex items-center justify-center"
            :exit="{ opacity: 0, y: -6, filter: 'blur(2px)' }"
            :initial="{ opacity: 0, y: 6, filter: 'blur(2px)' }"
            :transition="fade"
          >
            <BrandMark :back="focus === 'cvc'" :brand="spec.brand" />
          </motion.span>
        </AnimatePresence>
        <span aria-live="polite" class="sr-only">{{ spec.brand === 'unknown' ? '' : BRAND_NAMES[spec.brand] }}</span>
      </span>

      <!-- The number. A clear input over a drawn copy, so the groups can
          fade and slide while the caret stays native. -->
      <div class="relative h-full min-w-0 flex-1 overflow-hidden">
        <!-- Ghost digits sit at zinc-500 / dark zinc-400: upstream's zinc-300 / zinc-700 fell under 4.5:1. -->
        <motion.div
          ref="mirror"
          :animate="{ transform: `translateX(${-shift}px)` }"
          aria-hidden="true"
          class="pointer-events-none absolute inset-y-0 left-0 flex items-center whitespace-pre text-[15px] text-zinc-900 tabular-nums tracking-wide dark:text-zinc-100"
          :initial="false"
          :transition="slide"
        >
          <motion.span
            v-for="(size, i) in spec.groups"
            :key="`${spec.brand}-${size}-${i}`"
            :animate="{ opacity: collapsed && i !== spec.groups.length - 1 ? 0 : 1 }"
            :initial="false"
            :transition="fade"
          >
            {{ groups[i] ?? '' }}<span :class="cn('text-zinc-500 transition-opacity duration-150 dark:text-zinc-400', (collapsed || (number.length === 0 && focus !== 'number')) && 'opacity-0')">{{ ghost[i] }}</span>{{ i === spec.groups.length - 1 ? '' : ' ' }}
          </motion.span>
        </motion.div>
        <!-- Placeholder text sits at zinc-500 / dark zinc-400: upstream's zinc-400 / zinc-500 fell under 4.5:1. -->
        <span
          v-if="number.length === 0 && focus !== 'number'"
          class="pointer-events-none absolute inset-y-0 left-0 flex items-center text-[15px] text-zinc-500 dark:text-zinc-400"
        >
          Card number
        </span>
        <input
          :id="numberId"
          ref="numberInput"
          :aria-describedby="hintId"
          :aria-invalid="numberError"
          autocomplete="cc-number"
          :class="cn(
            'absolute inset-0 h-full w-full bg-transparent text-[15px] text-transparent tabular-nums tracking-wide caret-zinc-900 outline-none dark:caret-zinc-100',
            collapsed && 'pointer-events-none',
          )"
          inputmode="numeric"
          spellcheck="false"
          :tabindex="collapsed ? -1 : 0"
          :value="groups.join(' ')"
          @blur="onNumberBlur"
          @focus="onNumberFocus"
          @input="onNumber"
          @keydown="onNumberKey"
        >
        <button
          v-if="collapsed"
          :aria-label="`Edit card number ending ${number.slice(-4)}`"
          class="absolute inset-0 cursor-text rounded-md outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-inset"
          type="button"
          @click="editNumber"
        />
      </div>

      <AnimatePresence :initial="false">
        <motion.div
          v-if="collapsed"
          key="rest"
          :animate="{ opacity: 1, x: 0 }"
          class="flex shrink-0 items-center gap-3"
          :exit="{
            opacity: 0,
            x: 12,
            transition: { duration: reduceMotion ? 0 : 0.12 },
          }"
          :initial="{ opacity: 0, x: 16 }"
          :transition="{ ...slide, opacity: fade }"
        >
          <!-- Placeholders sit at zinc-500 / dark zinc-400: upstream's zinc-400 / zinc-500 fell under 4.5:1. -->
          <input
            ref="expiryInput"
            :aria-invalid="Boolean(expiryError)"
            aria-label="Expiry, month and year"
            autocomplete="cc-exp"
            :class="cn(
              'h-10 w-[4.6rem] bg-transparent text-[15px] tabular-nums outline-none placeholder:text-zinc-500 dark:placeholder:text-zinc-400',
              expiryError
                ? 'text-red-600 dark:text-red-400'
                : 'text-zinc-900 dark:text-zinc-100',
            )"
            inputmode="numeric"
            placeholder="MM / YY"
            :value="formatExpiry(expiry)"
            @blur="focus = null"
            @focus="focus = 'expiry'"
            @input="onExpiry"
            @keydown="onExpiryKey"
          >
          <input
            ref="cvcInput"
            aria-label="Security code"
            autocomplete="cc-csc"
            class="h-10 w-[2.6rem] bg-transparent text-[15px] text-zinc-900 tabular-nums outline-none placeholder:text-zinc-500 dark:text-zinc-100 dark:placeholder:text-zinc-400"
            inputmode="numeric"
            :placeholder="spec.cvc === 4 ? 'CVV' : 'CVC'"
            :value="cvc"
            @blur="focus = null"
            @focus="focus = 'cvc'"
            @input="onCvc"
            @keydown="onCvcKey"
          >
        </motion.div>
      </AnimatePresence>
    </motion.div>

    <div :id="hintId" class="relative mt-2 h-4 text-xs">
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.p
          :key="hint.key"
          :animate="{ opacity: 1, y: 0 }"
          :class="cn(
            'flex items-center gap-1.5',
            error
              ? 'text-red-600 dark:text-red-400'
              : 'text-zinc-500 dark:text-zinc-400',
          )"
          :exit="{ opacity: 0, y: -4 }"
          :initial="{ opacity: 0, y: 4 }"
          :transition="fade"
        >
          <template v-if="hint.text">
            {{ hint.text }}
          </template>
          <template v-else>
            <Lock aria-hidden="true" class="size-3" />
            Encrypted end to end
          </template>
        </motion.p>
      </AnimatePresence>
    </div>

    <span aria-live="polite" class="sr-only">{{ announcement }}</span>
    <button
      :aria-disabled="!ready"
      :class="cn(
        'mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl font-medium text-sm outline-none',
        'transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950',
        payTone,
      )"
      type="button"
      @click="pay"
    >
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.span
          :key="status"
          :animate="{ opacity: 1, y: 0 }"
          class="inline-flex items-center gap-2"
          :exit="{ opacity: 0, y: -8 }"
          :initial="{ opacity: 0, y: 8 }"
          :transition="fade"
        >
          <template v-if="status === 'idle'">
            {{ `Pay ${money}` }}
          </template>
          <template v-else-if="status === 'paying'">
            <span class="size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
            Processing
          </template>
          <template v-else>
            <Check aria-hidden="true" class="size-4" :stroke-width="2.5" />
            Paid {{ money }}
          </template>
        </motion.span>
      </AnimatePresence>
    </button>
  </div>
</template>
