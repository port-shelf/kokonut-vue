<!--
  ActionButton: the Retry and Undo pills on a toast.
  Ported from the ActionButton helper in Kokonut UI's promise-toast (https://kokonutui.com/docs/feedback/promise-toast, MIT).
-->
<script setup lang="ts">
import { motion } from 'motion-v'

const emit = defineEmits<{
  /** Called when the button is pressed. */
  click: []
}>()

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]
</script>

<template>
  <motion.button
    :animate="{ opacity: 1, filter: 'blur(0px)' }"
    class="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-zinc-100 px-3 font-medium text-[12.5px] outline-hidden transition-colors duration-150 hover:bg-zinc-200 focus-visible:ring-2 focus-visible:ring-zinc-500 active:bg-zinc-300 dark:bg-zinc-800 dark:focus-visible:ring-zinc-400 dark:active:bg-zinc-600 dark:hover:bg-zinc-700"
    :exit="{ opacity: 0, filter: 'blur(2px)', transition: { duration: 0.12 } }"
    :initial="{ opacity: 0, filter: 'blur(2px)' }"
    :transition="{ duration: 0.2, delay: 0.1, ease: EASE_OUT }"
    type="button"
    @click="emit('click')"
  >
    <slot />
  </motion.button>
</template>
