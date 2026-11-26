<!--
  DrawnCheck: a check mark that draws itself.
  Ported from the DrawnCheck helper in Kokonut UI's ai-schedule (https://kokonutui.com/docs/ai/ai-schedule, MIT).
-->
<script setup lang="ts">
import { motion } from 'motion-v'
import { EASE_OUT } from './utils'
</script>

<template>
  <svg
    aria-hidden="true"
    class="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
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
      stroke-width="2"
      :transition="{ duration: 0.35, ease: EASE_OUT, delay: 0.45 }"
    />
  </svg>
</template>
