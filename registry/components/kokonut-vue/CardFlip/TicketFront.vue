<!-- Default front face of Card Flip: an event ticket. -->
<script setup lang="ts">
import { TICKET } from './ticket'
import TicketField from './TicketField.vue'
</script>

<template>
  <div class="flex h-full flex-col p-5">
    <div class="flex items-center justify-between">
      <span class="font-medium text-[11px] text-zinc-500 uppercase tracking-[0.14em] dark:text-zinc-400">
        Admit one
      </span>
      <span class="rounded-md bg-orange-500 px-1.5 py-0.5 font-medium text-[11px] text-white tracking-wide">
        GA
      </span>
    </div>

    <div class="mt-6">
      <p class="font-medium text-orange-600 text-xs tabular-nums dark:text-orange-400">
        {{ TICKET.edition }}
      </p>
      <h2 class="mt-1 font-semibold text-[26px] leading-[1.05] tracking-tight">
        {{ TICKET.event }}
      </h2>
    </div>

    <dl class="mt-auto grid grid-cols-2 gap-x-4 gap-y-3">
      <TicketField label="Date" :value="TICKET.date" />
      <TicketField label="Doors" :value="TICKET.time" />
      <TicketField label="Venue" :value="TICKET.venue" wide />
    </dl>

    <div class="-mx-5 my-4 border-zinc-300 border-t border-dashed dark:border-zinc-700" />

    <div class="flex items-end justify-between">
      <div>
        <p class="text-[11px] text-zinc-500 dark:text-zinc-400">
          Holder
        </p>
        <p class="font-medium text-sm">
          {{ TICKET.holder }}
        </p>
      </div>
      <p class="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
        No. {{ TICKET.number }}
      </p>
    </div>
  </div>
</template>
