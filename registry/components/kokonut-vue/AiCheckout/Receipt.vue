<script setup lang="ts">
import { Check } from '@lucide/vue'

defineProps<{
  /** The amount paid, already formatted. */
  total: string
  /** Who was paid. */
  merchant: string
  /** The order number the charge returned. */
  orderId: string
  /** The delivery line, e.g. "Arrives in 2 days". */
  delivery: string
}>()
</script>

<template>
  <div class="flex items-center gap-3 rounded-[18px] bg-white px-3.5 py-3 ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/[0.08]">
    <span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-600/10 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-400">
      <Check aria-hidden="true" class="size-4" :stroke-width="2.5" />
    </span>
    <div class="min-w-0 flex-1">
      <p class="truncate text-[13.5px] text-zinc-900 dark:text-zinc-100">
        <span class="font-medium tabular-nums">{{ `Paid ${total}` }}</span><span class="text-zinc-500 dark:text-zinc-400">{{ ` to ${merchant}` }}</span>
      </p>
      <p class="mt-0.5 truncate text-[12px] text-zinc-500 dark:text-zinc-400">
        {{ delivery }}
      </p>
    </div>
    <span class="shrink-0 rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-600 dark:bg-white/[0.07] dark:text-zinc-300">{{ `#${orderId}` }}</span>
  </div>
</template>
