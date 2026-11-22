<!--
  DrawnCheck: a check mark that draws itself in.
  Ported from the DrawnCheck helper in Kokonut UI's save-status (https://kokonutui.com/docs/feedback/save-status, MIT).
-->
<script setup lang="ts">
import { motion } from 'motion-v'
import { EASE_OUT } from './defaults'

// motion-v listens for focus on every motion element, and Chrome makes an SVG
// element with a focus listener a tab stop, so the path gets tabindex="-1".
const DRAW = { duration: 0.25, delay: 0.1, ease: EASE_OUT }
</script>

<template>
  <svg
    aria-hidden="true"
    class="size-3.5 text-emerald-500"
    fill="none"
    viewBox="0 0 14 14"
  >
    <motion.path
      :animate="{ pathLength: 1 }"
      d="M2.8 7.3l2.7 2.6 5.7-5.8"
      :initial="{ pathLength: 0 }"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      :stroke-width="2"
      tabindex="-1"
      :transition="DRAW"
    />
  </svg>
</template>
