<!--
  Spinner: a ring with a turning quarter, in currentColor.
-->
<script setup lang="ts">
import { motion } from 'motion-v'
</script>

<template>
  <motion.svg
    tabindex="-1"
    :animate="{ rotate: 360 }"
    aria-hidden="true"
    class="size-3.5"
    fill="none"
    :transition="{
      duration: 0.6,
      ease: 'linear',
      repeat: Number.POSITIVE_INFINITY,
    }"
    viewBox="0 0 16 16"
  >
    <circle
      cx="8"
      cy="8"
      opacity="0.2"
      r="6.25"
      stroke="currentColor"
      stroke-width="1.5"
    />
    <path
      d="M8 1.75a6.25 6.25 0 0 1 6.25 6.25"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-width="1.5"
    />
  </motion.svg>
</template>
