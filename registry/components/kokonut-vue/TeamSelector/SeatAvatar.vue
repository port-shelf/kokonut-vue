<!--
  SeatAvatar: a member's photo or initials, or a numbered dashed circle for an open seat.
  Ported from the SeatAvatar helper in Kokonut UI's team-selector (https://kokonutui.com/docs/inputs/team-selector, MIT).
-->
<script setup lang="ts">
import type { Seat } from './team'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { getHue, getInitials } from './team'

defineProps<{
  /** The seat to draw. */
  seat: Seat
  /** Position of the seat in the stack, used to number open seats. */
  index: number
}>()

const base
  = 'flex size-10 items-center justify-center overflow-hidden rounded-full ring-2 ring-white dark:ring-zinc-900'
</script>

<template>
  <img
    v-if="seat.avatarUrl"
    alt=""
    :class="cn(base, 'bg-zinc-100 object-cover dark:bg-zinc-800')"
    draggable="false"
    height="40"
    :src="seat.avatarUrl"
    width="40"
  >
  <span
    v-else-if="seat.isOpen"
    :class="cn(
      base,
      'bg-white font-medium text-[11px] text-zinc-500 tabular-nums outline-dashed outline-1 outline-zinc-300 -outline-offset-3 dark:bg-zinc-900 dark:text-zinc-400 dark:outline-zinc-700',
    )"
  >{{ index + 1 }}</span>
  <span
    v-else
    :class="cn(
      base,
      'bg-[oklch(0.94_0.025_var(--hue))] font-medium text-[12px] text-[oklch(0.42_0.05_var(--hue))] dark:bg-[oklch(0.32_0.03_var(--hue))] dark:text-[oklch(0.86_0.04_var(--hue))]',
    )"
    :style="{ '--hue': getHue(seat.name) }"
  >{{ getInitials(seat.name) }}</span>
</template>
