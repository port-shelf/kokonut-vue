<!--
  MinusGlyph: a minus at two or more; a bin at one, since the next tap empties the line.
  Ported from the MinusGlyph helper in Kokonut UI's cart-button (https://kokonutui.com/docs/buttons/cart-button, MIT).
-->
<script setup lang="ts">
import { Minus, Trash2 } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'

defineProps<{
  /** Show the bin instead of the minus. */
  bin: boolean
  /** Skip the swap animation. */
  reduceMotion: boolean
}>()
</script>

<template>
  <AnimatePresence :initial="false" mode="popLayout">
    <motion.span
      :key="bin ? 'bin' : 'minus'"
      :animate="{ opacity: 1, scale: 1, filter: 'blur(0px)' }"
      class="flex"
      :exit="{ opacity: 0, scale: 0.6, filter: 'blur(2px)' }"
      :initial="{ opacity: 0, scale: 0.6, filter: 'blur(2px)' }"
      :transition="reduceMotion ? { duration: 0 } : { duration: 0.16 }"
    >
      <Trash2 v-if="bin" aria-hidden="true" class="size-3.5" />
      <Minus v-else aria-hidden="true" class="size-4" />
    </motion.span>
  </AnimatePresence>
</template>
