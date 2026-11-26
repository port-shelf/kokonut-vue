<!--
  CourierRow: the courier, with a Message button when it's wanted.
  Ported from the CourierRow helper in Kokonut UI's ai-order-status (https://kokonutui.com/docs/ai/ai-order-status, MIT).
-->
<script setup lang="ts">
import type { DeliveryOrder } from '.'
import { MessageCircle } from '@lucide/vue'

const props = defineProps<{
  /** The order, for the courier's name and vehicle. */
  order: DeliveryOrder
  /** Shows the Message button. */
  showMessage: boolean
}>()

const emit = defineEmits<{
  /** The Message button was pressed. */
  message: []
}>()
</script>

<template>
  <div class="flex items-center gap-3 border-black/[0.06] border-t px-4 py-3 dark:border-white/[0.08]">
    <span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-sky-100 font-semibold text-[12px] text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
      {{ props.order.courier.slice(0, 1) }}
    </span>
    <span class="min-w-0 flex-1">
      <span class="block truncate font-medium text-[13.5px] text-zinc-900 dark:text-zinc-100">
        {{ props.order.courier }}
      </span>
      <span class="block truncate text-[12px] text-zinc-500 dark:text-zinc-400">
        {{ props.order.vehicle }}
      </span>
    </span>
    <button
      v-if="props.showMessage"
      class="flex h-8 items-center gap-1.5 rounded-full px-3 font-medium text-[12.5px] text-zinc-700 outline-hidden ring-1 ring-black/[0.08] transition-colors duration-150 hover:bg-zinc-50 focus-visible:ring-2 focus-visible:ring-blue-600 active:bg-zinc-100 dark:text-zinc-200 dark:ring-white/10 dark:focus-visible:ring-blue-400 dark:active:bg-white/[0.08] dark:hover:bg-white/[0.05]"
      type="button"
      @click="emit('message')"
    >
      <MessageCircle aria-hidden="true" class="size-3.5" />
      Message
    </button>
  </div>
</template>
