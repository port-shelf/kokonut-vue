<!--
  DrawnCheck: a check that draws itself in a green dot, after a delay.
-->
<script setup lang="ts">
import { motion } from 'motion-v'
import { EASE_OUT } from './utils'

defineProps<{
  /** Seconds to wait before the check starts drawing. */
  delay: number
}>()
</script>

<template>
  <span class="flex size-4 shrink-0 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-500/15">
    <svg
      aria-hidden="true"
      class="size-2.5 text-emerald-600 dark:text-emerald-400"
      fill="none"
      viewBox="0 0 16 16"
    >
      <motion.path
        tabindex="-1"
        :animate="{ pathLength: 1, opacity: 1 }"
        d="M3.5 8.5l3 3 6-7"
        :initial="{ pathLength: 0, opacity: 0 }"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="2.5"
        :transition="{ duration: 0.3, ease: EASE_OUT, delay }"
      />
    </svg>
  </span>
</template>
