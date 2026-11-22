<script setup lang="ts">
import { motion } from 'motion-v'
import { EASE_OUT } from './upload'

defineProps<{
  /** Draws the check at once instead of stroking it in. */
  reduceMotion: boolean
}>()
</script>

<template>
  <svg
    aria-hidden="true"
    class="size-4 text-emerald-600 dark:text-emerald-400"
    fill="none"
    viewBox="0 0 16 16"
  >
    <motion.path
      tabindex="-1"
      :animate="{ pathLength: 1 }"
      d="M3.5 8.5 6.5 11.5 12.5 4.5"
      :initial="{ pathLength: reduceMotion ? 1 : 0 }"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width="1.75"
      :transition="{ duration: 0.32, ease: EASE_OUT, delay: 0.05 }"
    />
  </svg>
</template>
