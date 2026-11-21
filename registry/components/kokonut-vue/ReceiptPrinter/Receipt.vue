<!-- The receipt printed by ReceiptPrinter; ported from the Receipt function in Kokonut UI's receipt-printer (MIT). -->
<script setup lang="ts">
import type { ReceiptItem } from './printer'
import { computed } from 'vue'
import { BARS } from './printer'

const props = defineProps<{
  merchant: string
  order: string
  date: string
  items: ReceiptItem[]
  tax: number
  currency: string
}>()

const DASHES = '- '.repeat(40)
function money(n: number): string {
  return n.toFixed(2)
}
const subtotal = computed(() => props.items.reduce((sum, i) => sum + i.quantity * i.price, 0))
const taxAmount = computed(() => subtotal.value * props.tax)
</script>

<template>
  <div class="px-5 pt-6 pb-8 font-mono text-[11px] text-zinc-800 leading-[15px]">
    <p class="text-center font-semibold text-xs tracking-[0.2em]">
      {{ merchant.toUpperCase() }}
    </p>
    <p class="text-center text-zinc-500">
      {{ date }}
    </p>
    <p class="text-center text-zinc-500">
      Order {{ order }}
    </p>
    <p
      aria-hidden="true"
      class="my-[7px] overflow-hidden whitespace-nowrap text-zinc-400"
    >
      {{ DASHES }}
    </p>
    <p
      v-for="item in items"
      :key="item.name"
      class="flex justify-between gap-3"
    >
      <span class="truncate">{{ item.quantity }} × {{ item.name }}</span>
      <span class="tabular-nums">{{ money(item.quantity * item.price) }}</span>
    </p>
    <p
      aria-hidden="true"
      class="my-[7px] overflow-hidden whitespace-nowrap text-zinc-400"
    >
      {{ DASHES }}
    </p>
    <p class="flex justify-between text-zinc-500">
      <span>Subtotal</span>
      <span class="tabular-nums">{{ money(subtotal) }}</span>
    </p>
    <p class="flex justify-between text-zinc-500">
      <span>Tax {{ Math.round(tax * 100) }}%</span>
      <span class="tabular-nums">{{ money(taxAmount) }}</span>
    </p>
    <p class="mt-1 flex justify-between font-semibold text-[13px]">
      <span>Total</span>
      <span class="tabular-nums">{{ currency }}{{ money(subtotal + taxAmount) }}</span>
    </p>
    <div aria-hidden="true" class="mt-4 flex h-9 justify-center gap-px">
      <span
        v-for="(width, i) in BARS"
        :key="`bar-${i}`"
        :class="i % 2 ? 'bg-transparent' : 'bg-zinc-800'"
        :style="{ width: `${width}px` }"
      />
    </div>
    <p class="mt-3 text-center text-zinc-500">
      Thank you, come again
    </p>
  </div>
</template>
