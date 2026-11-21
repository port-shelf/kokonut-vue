<!-- Default back face of Card Flip: the ticket's entry code and seat. -->
<script setup lang="ts">
import { QR_PATH, QR_SIZE, TICKET } from './ticket'
import TicketField from './TicketField.vue'
</script>

<template>
  <div class="flex h-full flex-col p-5">
    <div class="flex items-center justify-between">
      <span class="font-medium text-[11px] text-zinc-500 uppercase tracking-[0.14em] dark:text-zinc-400">
        Scan at entry
      </span>
      <span class="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
        #{{ TICKET.number }}
      </span>
    </div>

    <div class="mx-auto mt-4 w-[62%] rounded-xl bg-white p-2.5 ring-1 ring-zinc-200 dark:ring-0">
      <svg
        :aria-label="`Entry code ${TICKET.number}`"
        class="block h-auto w-full"
        role="img"
        shape-rendering="crispEdges"
        :viewBox="`0 0 ${QR_SIZE} ${QR_SIZE}`"
      >
        <path :d="QR_PATH" fill="#18181b" />
      </svg>
    </div>

    <dl class="mt-auto grid grid-cols-4 gap-2 text-center">
      <TicketField label="Gate" :value="TICKET.gate" />
      <TicketField label="Section" :value="TICKET.section" />
      <TicketField label="Row" :value="TICKET.row" />
      <TicketField label="Seat" :value="TICKET.seat" />
    </dl>

    <p class="mt-4 border-zinc-200 border-t pt-3 text-[11px] text-zinc-500 leading-snug dark:border-zinc-800 dark:text-zinc-400">
      Valid for one entry. Re-entry with wristband only.
    </p>
  </div>
</template>
