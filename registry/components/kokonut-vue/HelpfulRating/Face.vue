<!--
  Face: one face that bends its mouth, brows and eyes toward the answer, and glances and leans toward the one under the pointer.
  Ported from the Face helper in Kokonut UI's helpful-rating (https://kokonutui.com/docs/feedback/helpful-rating, MIT).
-->
<script setup lang="ts">
import type { Level } from './defaults'
import { motion } from 'motion-v'
import { browPath, EASE_OUT, FACE, mouthPath } from './defaults'

const props = defineProps<{
  /** The answer the face is showing. */
  level: Level
  /** How far the face leans: negative toward the left, positive toward the right. */
  look: number
  /** Whether the feedback has been sent, which makes the face hop. */
  sent: boolean
}>()

const SIDES = [-1, 1] as const
const EYES = [36, 64]
const HOP = { duration: 0.45, times: [0, 0.4, 1], ease: EASE_OUT }
const HOP_ANIMATE = { y: [0, -8, 0] as number[] }
const REST_ANIMATE = { y: 0 }
const FILL_STYLE = (color: string): Record<string, string> => ({ fill: color, transition: 'fill 200ms ease-out' })

// motion-v listens for focus on every motion element, and Chrome makes an SVG
// element with a focus listener a tab stop; tabindex="-1" keeps the face out
// of the Tab order.
</script>

<template>
  <motion.div
    :animate="sent ? HOP_ANIMATE : REST_ANIMATE"
    class="size-20"
    :transition="sent ? HOP : FACE"
  >
    <motion.svg
      :animate="{ rotate: look * 3 }"
      aria-hidden="true"
      class="size-20"
      :initial="false"
      tabindex="-1"
      :transition="FACE"
      viewBox="0 0 100 100"
    >
      <circle
        cx="50"
        cy="50"
        r="47"
        :style="FILL_STYLE(props.level.color)"
      />
      <motion.g
        :animate="{ x: look * 2.5 }"
        :initial="false"
        tabindex="-1"
        :transition="FACE"
      >
        <motion.path
          v-for="side in SIDES"
          :key="`brow${side}`"
          :animate="{
            d: browPath(side, level.brow),
            opacity: level.brow ? 1 : 0,
          }"
          fill="none"
          :initial="false"
          stroke="white"
          stroke-linecap="round"
          stroke-width="4"
          tabindex="-1"
          :transition="FACE"
        />
        <motion.ellipse
          v-for="cx in EYES"
          :key="cx"
          :animate="{ ry: level.eye }"
          :cx="cx"
          cy="44"
          fill="white"
          :initial="false"
          rx="5"
          tabindex="-1"
          :transition="FACE"
        />
        <motion.path
          :animate="{ d: mouthPath(level.mouth) }"
          fill="none"
          :initial="false"
          stroke="white"
          stroke-linecap="round"
          stroke-width="5"
          tabindex="-1"
          :transition="FACE"
        />
      </motion.g>
    </motion.svg>
  </motion.div>
</template>
