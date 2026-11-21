<script setup lang="ts">
import { X } from '@lucide/vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { RAIL_MS } from './defaults'

export type StepState = 'done' | 'active' | 'pending' | 'failed'

defineProps<{
  /** Where this step stands. */
  state: StepState
}>()
</script>

<template>
  <span class="relative flex size-5 shrink-0 items-center justify-center">
    <!-- Pending: an empty ring. Active: the ring with a turning arc. -->
    <span
      :class="cn(
        'absolute inset-0 rounded-full border-[1.5px] transition-colors duration-200 ease-out',
        (state === 'pending' || state === 'active')
          && 'border-zinc-200 dark:border-zinc-700',
        state === 'done'
          && 'border-zinc-900 bg-zinc-900 dark:border-zinc-100 dark:bg-zinc-100',
        state === 'failed' && 'border-red-500 bg-red-500',
      )"
    />
    <!-- Fades in once the rail has arrived, then turns. A quick turn reads as fast progress; reduced motion keeps the still arc. -->
    <span
      v-if="state === 'active'"
      class="absolute inset-0 animate-[kokonutui-ct-in_200ms_ease-out_both] motion-reduce:animate-none"
      :style="{ animationDelay: `${RAIL_MS - 100}ms` }"
    >
      <svg
        aria-hidden="true"
        class="size-full animate-spin text-zinc-900 [animation-duration:750ms] motion-reduce:animate-none dark:text-zinc-100"
        fill="none"
        viewBox="0 0 20 20"
      >
        <path
          d="M10 1.25A8.75 8.75 0 0 1 18.75 10"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-width="1.5"
        />
      </svg>
    </span>
    <svg
      v-if="state === 'done'"
      aria-hidden="true"
      class="relative size-3 text-white dark:text-zinc-900"
      fill="none"
      viewBox="0 0 12 12"
    >
      <!-- The tick draws once, as the step finishes. -->
      <path
        class="animate-[kokonutui-ct-draw_300ms_cubic-bezier(0.23,1,0.32,1)_both] motion-reduce:animate-none"
        d="M2.5 6.25 5 8.5l4.5-5"
        pathLength="1"
        stroke="currentColor"
        stroke-dasharray="1"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="1.75"
      />
    </svg>
    <X
      v-if="state === 'failed'"
      aria-hidden="true"
      class="relative size-3 text-white"
      :stroke-width="3"
    />
  </span>
</template>
