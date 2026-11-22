<!--
  CheckGlyph: the small icon in front of a check row: spinner, drawn tick or cross.
  Ported from the CheckGlyph helper in Kokonut UI's inline-alert (https://kokonutui.com/docs/feedback/inline-alert, MIT).
-->
<script setup lang="ts">
import { LoaderCircle } from '@lucide/vue'
import { motion } from 'motion-v'
import { EASE_OUT } from './defaults'

defineProps<{
  /** "Running", "Passed" or "Failed". */
  status: string
}>()
</script>

<template>
  <LoaderCircle
    v-if="status === 'Running'"
    aria-hidden="true"
    class="size-4 animate-spin text-sky-500"
  />
  <svg
    v-else-if="status === 'Passed'"
    aria-hidden="true"
    class="size-4 text-emerald-500"
    fill="none"
    viewBox="0 0 16 16"
  >
    <circle :cx="8" :cy="8" fill="currentColor" :opacity="0.15" :r="8" />
    <!-- motion-v listens for focus on every motion element, and Chrome makes an SVG element with a focus listener a tab stop: tabindex="-1" keeps it out of the Tab order. -->
    <motion.path
      :animate="{ pathLength: 1 }"
      d="M5 8.2l2 2 4-4.2"
      :initial="{ pathLength: 0 }"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      :stroke-width="1.8"
      tabindex="-1"
      :transition="{ duration: 0.25, delay: 0.05, ease: EASE_OUT }"
    />
  </svg>
  <svg
    v-else
    aria-hidden="true"
    class="size-4 text-rose-500"
    fill="none"
    viewBox="0 0 16 16"
  >
    <circle :cx="8" :cy="8" fill="currentColor" :opacity="0.15" :r="8" />
    <path
      d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4"
      stroke="currentColor"
      stroke-linecap="round"
      :stroke-width="1.8"
    />
  </svg>
</template>
