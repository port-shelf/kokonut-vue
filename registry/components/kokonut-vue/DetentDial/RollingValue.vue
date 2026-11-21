<!--
  RollingValue: each character rolls on its own, so going from 21.5 to 22.0 only moves the digits that changed. A touch of blur hides the overlap between the outgoing and incoming glyph.
  Ported from the RollingValue helper in Kokonut UI's detent-dial (https://kokonutui.com/docs/inputs/detent-dial, MIT).
-->
<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { ROLL_TRANSITION, rollVariants } from './dial'

const props = defineProps<{
  /** The text to show; each character rolls in and out by itself. */
  text: string
  /** Direction of the latest change: 1 rolls up, -1 rolls down. */
  direction: 1 | -1
  /** Turns the roll into a plain swap. */
  reduceMotion: boolean
}>()

const offset = computed(() => (props.reduceMotion ? 0 : props.direction * 10))
const chars = computed(() => props.text.split(''))
</script>

<template>
  <span
    aria-hidden="true"
    class="relative flex font-medium text-3xl text-zinc-900 tabular-nums tracking-tight dark:text-zinc-100"
  >
    <!-- Position is the identity: the same slot keeps its node. -->
    <span
      v-for="(char, index) in chars"
      :key="index"
      class="relative inline-flex overflow-hidden"
    >
      <AnimatePresence :custom="offset" :initial="false" mode="popLayout">
        <motion.span
          :key="char"
          animate="center"
          :custom="offset"
          exit="exit"
          initial="enter"
          :transition="ROLL_TRANSITION"
          :variants="rollVariants"
        >{{ char }}</motion.span>
      </AnimatePresence>
    </span>
  </span>
</template>
