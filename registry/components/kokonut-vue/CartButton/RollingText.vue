<!--
  RollingText: each character rolls on its own, keyed by its place from the right.
  Ported from the RollingText helper in Kokonut UI's cart-button (https://kokonutui.com/docs/buttons/cart-button, MIT).
-->
<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'

const props = defineProps<{
  /** The text to show; each character rolls in and out by itself. */
  text: string
  /** 1 rolls characters up as they change, -1 rolls them down. */
  direction: number
  /** Skip the roll and swap instantly. */
  reduceMotion: boolean
}>()

const EASE_OUT = [0.23, 1, 0.32, 1] as const

const places = computed(() => props.text.split('').map((char, index) => ({
  char,
  place: props.text.length - index,
})))

const variants = {
  in: (dir: number) => ({ y: dir * 12, opacity: 0 }),
  out: (dir: number) => ({ y: dir * -12, opacity: 0 }),
}
</script>

<template>
  <span class="inline-flex overflow-hidden tabular-nums">
    <span v-for="{ char, place } in places" :key="place" class="relative inline-block">
      <AnimatePresence :custom="direction" :initial="false" mode="popLayout">
        <motion.span
          :key="char"
          :animate="{ y: 0, opacity: 1 }"
          class="inline-block"
          :custom="direction"
          :exit="reduceMotion ? { opacity: 0 } : 'out'"
          :initial="reduceMotion ? { opacity: 0 } : 'in'"
          :transition="reduceMotion ? { duration: 0 } : { duration: 0.24, ease: EASE_OUT }"
          :variants="variants"
        >
          {{ char }}
        </motion.span>
      </AnimatePresence>
    </span>
  </span>
</template>
