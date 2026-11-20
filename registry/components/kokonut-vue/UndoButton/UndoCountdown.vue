<!--
  UndoCountdown: the seconds left, which roll upward as they change.
  Ported from the Countdown helper in Kokonut UI's undo-button (https://kokonutui.com/docs/buttons/undo-button, MIT).
-->
<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'

defineProps<{
  /** The number to show. */
  value: number
  /** Skip the roll and swap instantly. */
  reduceMotion: boolean
}>()

const EASE_OUT = [0.23, 1, 0.32, 1] as const
</script>

<template>
  <span class="relative inline-flex h-5 min-w-[1ch] justify-center overflow-hidden text-zinc-500 tabular-nums dark:text-zinc-400">
    <AnimatePresence :initial="false" mode="popLayout">
      <motion.span
        :key="value"
        :animate="{ y: 0, opacity: 1 }"
        class="leading-5"
        :exit="{ y: -10, opacity: 0 }"
        :initial="{ y: 10, opacity: 0 }"
        :transition="reduceMotion ? { duration: 0 } : { duration: 0.2, ease: EASE_OUT }"
      >
        {{ value }}
      </motion.span>
    </AnimatePresence>
  </span>
</template>
