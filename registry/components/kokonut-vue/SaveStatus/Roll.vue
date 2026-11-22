<!--
  Roll: a number that rolls up when it grows and down when it shrinks.
  Ported from the Roll helper in Kokonut UI's save-status (https://kokonutui.com/docs/feedback/save-status, MIT).
-->
<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { onUpdated } from 'vue'
import { EASE_OUT } from './defaults'

const props = defineProps<{
  /** The number to show. */
  value: number
}>()

const TRANSITION = { duration: 0.2, ease: EASE_OUT }

let previous = props.value

// Read while rendering, like the ref in React: the direction is the one the
// value is moving in, and `previous` only catches up after the render.
function isUp(): boolean {
  return props.value >= previous
}

onUpdated(() => {
  previous = props.value
})
</script>

<template>
  <span class="relative inline-flex overflow-hidden">
    <AnimatePresence :initial="false" mode="popLayout">
      <motion.span
        :key="value"
        :animate="{ y: '0%', opacity: 1 }"
        :exit="{ y: isUp() ? '-70%' : '70%', opacity: 0 }"
        :initial="{ y: isUp() ? '70%' : '-70%', opacity: 0 }"
        :transition="TRANSITION"
      >
        {{ value }}
      </motion.span>
    </AnimatePresence>
  </span>
</template>
