<!--
  MarkStroke: the grease-pencil circle (pick) or cross (reject) drawn over a frame.
  Ported from the MarkStroke helper in Kokonut UI's contact-sheet (https://kokonutui.com/docs/media/contact-sheet, MIT).
-->
<script setup lang="ts">
import type { Transition } from 'motion-v'
import type { Mark } from './defaults'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { DRAW_EASE, loopPath } from './defaults'

const props = defineProps<{
  /** Which mark to draw. */
  mark: Mark
  /** The frame's index, which seeds the loop's wobble. */
  index: number
  /** Skip the draw and the fade. */
  reduceMotion: boolean
}>()

const paths = computed(() =>
  props.mark === 'pick'
    ? [loopPath(props.index)]
    : ['M14 16 Q 48 46 86 84', 'M84 14 Q 54 50 16 86'],
)

function drawTransition(delay: number): Transition {
  return props.reduceMotion
    ? { duration: 0 }
    : {
        pathLength: { duration: 0.32, ease: DRAW_EASE, delay },
        opacity: { duration: 0 },
      }
}
</script>

<template>
  <!-- motion-v listens for focus on every motion element, and Chrome makes an SVG element with a focus listener a tab stop, so the svg and paths get tabindex="-1". -->
  <motion.svg
    aria-hidden="true"
    class="pointer-events-none absolute -inset-1.5 z-10 h-[calc(100%+12px)] w-[calc(100%+12px)] overflow-visible text-red-600 [filter:drop-shadow(1px_0_0_#000)_drop-shadow(-1px_0_0_#000)_drop-shadow(0_1px_0_#000)_drop-shadow(0_-1px_0_#000)] dark:text-red-500"
    :exit="{ opacity: 0, transition: { duration: reduceMotion ? 0 : 0.15 } }"
    preserveAspectRatio="none"
    tabindex="-1"
    viewBox="0 0 100 100"
  >
    <motion.path
      v-for="(d, i) in paths"
      :key="d"
      :animate="{ pathLength: 1, opacity: 1 }"
      :d="d"
      fill="none"
      :initial="{ pathLength: 0, opacity: 1 }"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      :stroke-width="3"
      tabindex="-1"
      :transition="drawTransition(i * 0.2)"
      vector-effect="non-scaling-stroke"
    />
  </motion.svg>
</template>
