<!--
  Currency Transfer: transfer tracker that converts the amount in place, walks through each step on a filling rail and ends with a copyable reference.
  Ported from Kokonut UI's currency-transfer (https://kokonutui.com/docs/cards/currency-transfer, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { TransferAccount, TransferStatus } from '.'
import type { StepState } from './StepNode.vue'
import { RotateCcw } from '@lucide/vue'
import { computed, onMounted, ref, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_FROM, DEFAULT_TO, EASE_IN_OUT_CSS, PILL, RAIL_MS, STATUSES, STEP_MS, WAIT_AT } from './defaults'
import { formatNumber, initialsOf, symbolOf } from './format'
import RollingNumber from './RollingNumber.vue'
import StepNode from './StepNode.vue'
import SwapSymbol from './SwapSymbol.vue'
import TxnId from './TxnId.vue'
import { useProgress } from './useProgress'

export interface CurrencyTransferProps {
  /** Sending account and amount. */
  from?: TransferAccount
  /** Receiving account and amount. Its `name` labels the card. */
  to?: TransferAccount
  /** Units of `to.currency` per one unit of `from.currency`. */
  rate?: number
  /** Transaction reference, copyable from the footer. */
  txnId?: string
  /** When the rate was locked, e.g. "10:45 AM". */
  timestamp?: string
  /**
   * Controlled status. While "processing" the steps run up to the last
   * one and wait there. Leave unset for a demo that completes on its own.
   */
  status?: TransferStatus
  /** BCP 47 locale for amounts, symbols and the rate. */
  locale?: string
  /** Shows a Retry button when the transfer has failed. Also usable as `@retry`. */
  onRetry?: () => void
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<CurrencyTransferProps>(), {
  from: () => DEFAULT_FROM,
  to: () => DEFAULT_TO,
  rate: 0.92,
  txnId: 'TXN-DAB3UL494',
  timestamp: '10:45 AM',
  status: undefined,
  locale: 'en-US',
  onRetry: undefined,
})

const demoStatus = ref<TransferStatus>('processing')
const isControlled = computed(() => props.status !== undefined)
const current = computed<TransferStatus>(() => props.status ?? demoStatus.value)
const done = useProgress(current)

// Demo only: once the run reaches the last step, the money arrives.
onMounted(() => {
  watch([isControlled, current, done], ([controlled, status, count], _old, onCleanup) => {
    if (controlled || status !== 'processing' || count < WAIT_AT)
      return
    const timer = setTimeout(() => {
      demoStatus.value = 'completed'
    }, STEP_MS)
    onCleanup(() => clearTimeout(timer))
  }, { immediate: true })
})

const converted = computed(() => done.value >= 2)
const shown = computed(() => (converted.value ? props.to : props.from))
const recipient = computed(() => props.to.name ?? props.to.bank)
const toAccount = computed(() => `${props.to.bank}${props.to.last4 ? ` ••${props.to.last4}` : ''}`)
const fromAccount = computed(() => `${props.from.bank}${props.from.last4 ? ` ••${props.from.last4}` : ''}`)
const rateText = computed(() => `1 ${props.from.currency} = ${formatNumber(props.rate, props.locale, 4)} ${props.to.currency}`)
const arrived = computed(() => current.value === 'completed')

const steps = computed(() => [
  { id: 'paid', title: 'Payment received', detail: `From ${fromAccount.value}` },
  { id: 'converted', title: `Converted to ${props.to.currency}`, detail: rateText.value },
  { id: 'sent', title: `Sent to ${props.to.bank}`, detail: toAccount.value },
  {
    id: 'arrived',
    title: arrived.value ? 'Arrived' : 'Arriving',
    detail: arrived.value
      ? `${recipient.value} can use it now`
      : 'Usually within a minute',
  },
])

function stateOf(index: number): StepState {
  if (index < done.value)
    return 'done'
  if (index === done.value)
    return current.value === 'failed' ? 'failed' : 'active'
  return 'pending'
}

const liveText = computed(() => {
  if (arrived.value)
    return `Transfer arrived. ${formatNumber(props.to.amount, props.locale, 2)} ${props.to.currency} to ${recipient.value}.`
  if (current.value === 'failed')
    return `Transfer failed. Refunded to ${fromAccount.value}.`
  return steps.value[Math.min(done.value, 3)].title
})

const shownText = computed(() => `${formatNumber(shown.value.amount, props.locale, 2)} ${shown.value.currency}`)
const summary = computed(() => `${formatNumber(props.from.amount, props.locale, 2)} ${props.from.currency} sent · ${formatNumber(props.to.amount, props.locale, 2)} ${props.to.currency} received`)
const railStyle = { transitionDuration: `${RAIL_MS}ms`, transitionTimingFunction: EASE_IN_OUT_CSS }
const blurIn = 'block animate-[kokonutui-ct-in_200ms_ease-out_both] motion-reduce:animate-none'
</script>

<template>
  <div
    :class="cn(
      'mx-auto w-full max-w-sm rounded-2xl bg-white p-5 ring-1 ring-zinc-200/80 dark:bg-zinc-900 dark:ring-zinc-800',
      'shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_24px_-12px_rgb(0_0_0/0.12)]',
      props.class,
    )"
  >
    <!-- eslint-disable-next-line vue-a11y/form-control-has-label -- <output> is a live region here, not a form control -->
    <output aria-live="polite" class="sr-only">{{ liveText }}</output>

    <!-- Who it's for, and where it stands. -->
    <div class="flex items-center gap-3">
      <span
        aria-hidden="true"
        class="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 font-medium text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
      >
        {{ initialsOf(recipient) }}
      </span>
      <div class="min-w-0 flex-1 leading-tight">
        <p class="truncate font-medium text-sm text-zinc-900 dark:text-zinc-100">
          {{ recipient }}
        </p>
        <p class="truncate text-xs text-zinc-500 dark:text-zinc-400">
          {{ toAccount }}
        </p>
      </div>
      <!-- Every label sits in one cell, so the pill keeps its width and the words crossfade instead of snapping. -->
      <span
        :class="cn(
          'inline-grid h-6 shrink-0 items-center rounded-full px-2 font-medium text-[11px] transition-colors duration-200 ease-out',
          PILL[current].className,
        )"
      >
        <span
          v-for="key in STATUSES"
          :key="key"
          :aria-hidden="key !== current"
          :class="cn(
            'col-start-1 row-start-1 text-center transition-[opacity,filter] duration-200 ease-out motion-reduce:transition-[opacity]',
            key === current ? 'opacity-100' : 'opacity-0 blur-[2px]',
          )"
        >
          {{ PILL[key].label }}
        </span>
      </span>
    </div>

    <!-- The amount converts in place once the conversion step is done. -->
    <div class="mt-6">
      <p class="font-semibold text-4xl text-zinc-900 tracking-tight dark:text-zinc-50">
        <span class="sr-only">{{ shownText }}</span>
        <SwapSymbol
          :from="symbolOf(from, locale)"
          :show-to="converted"
          :to="symbolOf(to, locale)"
        />
        <RollingNumber :value="formatNumber(shown.amount, locale, 2)" />
      </p>
      <p class="mt-1 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
        {{ summary }}
      </p>
    </div>

    <ol class="mt-6">
      <li v-for="(step, index) in steps" :key="step.id" class="flex gap-3">
        <div class="flex flex-col items-center">
          <StepNode :state="stateOf(index)" />
          <!-- When a step finishes, the rail runs down to the next one. -->
          <span
            v-if="index < steps.length - 1"
            class="relative my-1 w-[1.5px] flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
          >
            <span
              :class="cn(
                'absolute inset-0 origin-top bg-zinc-900 transition-[scale] motion-reduce:transition-none dark:bg-zinc-100',
                index < done ? 'scale-y-100' : 'scale-y-0',
              )"
              :style="railStyle"
            />
          </span>
        </div>
        <div :class="cn('min-w-0 flex-1', index < steps.length - 1 && 'pb-4')">
          <p
            :class="cn(
              'text-sm leading-5 transition-colors duration-200 ease-out',
              stateOf(index) === 'pending'
                ? 'text-zinc-500 dark:text-zinc-400'
                : 'text-zinc-900 dark:text-zinc-100',
              stateOf(index) === 'failed' && 'text-red-600 dark:text-red-400',
            )"
          >
            <!-- Keyed, so changed words blur in rather than snap. -->
            <span :key="stateOf(index) === 'failed' ? 'failed' : step.title" :class="blurIn">{{ stateOf(index) === 'failed' ? "Couldn't complete" : step.title }}</span>
          </p>
          <p
            class="mt-0.5 text-xs tabular-nums text-zinc-500 transition-colors duration-200 ease-out dark:text-zinc-400"
          >
            <span :key="stateOf(index) === 'failed' ? 'failed' : step.detail" :class="blurIn">{{ stateOf(index) === 'failed' ? `Refunded to ${fromAccount}` : step.detail }}</span>
          </p>
          <button
            v-if="stateOf(index) === 'failed' && onRetry"
            class="mt-2 inline-flex h-7 animate-[kokonutui-ct-in_200ms_ease-out_150ms_both] items-center gap-1.5 rounded-md bg-zinc-900 px-2.5 font-medium text-white text-xs transition-colors duration-150 hover:bg-zinc-700 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 motion-reduce:animate-none dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            type="button"
            @click="onRetry"
          >
            <RotateCcw aria-hidden="true" class="size-3" />
            Retry
          </button>
        </div>
      </li>
    </ol>

    <div class="mt-5 flex items-center justify-between border-zinc-100 border-t pt-4 text-xs dark:border-zinc-800">
      <TxnId :id="txnId" />
      <span class="text-zinc-500 dark:text-zinc-400">Rate locked {{ timestamp }}</span>
    </div>
  </div>
</template>

<!-- Tick draw and text blur-in; prefixed so they cannot clash with app CSS. -->
<style>
@keyframes kokonutui-ct-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes kokonutui-ct-in{from{opacity:0;filter:blur(2px)}}
</style>
