<!--
  Heart button of Momentum Rail: the fill rises from the base through a clip, no scale.
  Ported from Kokonut UI's carousel-cards (https://kokonutui.com/docs/cards/carousel-cards, MIT).
-->
<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** Title of the card, used for the accessible name. */
  label: string
  /** Whether the card is saved. */
  saved: boolean
}>()

defineEmits<{
  /** Called when the heart is pressed. */
  toggle: []
}>()

const HEART = 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z'
</script>

<template>
  <button
    :aria-label="`Save ${label}`"
    :aria-pressed="saved"
    class="absolute top-2.5 right-2.5 z-10 grid size-9 cursor-pointer place-items-center rounded-full bg-white text-zinc-900 shadow-sm ring-1 ring-black/5 transition-colors duration-150 ease-out hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-zinc-900 focus-visible:outline-offset-2 dark:bg-zinc-950 dark:text-zinc-100 dark:ring-white/10 dark:focus-visible:outline-zinc-100 dark:hover:bg-zinc-900"
    type="button"
    @click="$emit('toggle')"
  >
    <span class="relative size-[18px]">
      <svg
        aria-hidden="true"
        :class="cn('absolute inset-0 size-full transition-colors duration-200', saved && 'text-rose-500')"
        fill="none"
        stroke="currentColor"
        stroke-linejoin="round"
        stroke-width="2"
        viewBox="0 0 24 24"
      >
        <path :d="HEART" />
      </svg>
      <span
        class="absolute inset-0 transition-[clip-path] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
        :style="{ clipPath: saved ? 'inset(0 0 0 0)' : 'inset(100% 0 0 0)' }"
      >
        <svg aria-hidden="true" class="size-full fill-rose-500 stroke-rose-500" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24">
          <path :d="HEART" />
        </svg>
      </span>
    </span>
  </button>
</template>
