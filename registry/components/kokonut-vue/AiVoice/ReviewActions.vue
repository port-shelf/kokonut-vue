<!--
  The Discard and Send buttons shown while a take is in review.
  Part of AI Voice, ported from Kokonut UI's ai-voice (https://kokonutui.com/docs/ai/ai-voice, MIT).
-->
<script setup lang="ts">
import { ArrowUp, X } from '@lucide/vue'
import { motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineEmits<{
  /** The user threw the take away. */
  discard: []
  /** The user sent the take. */
  send: []
}>()

const ACTION_FOCUS
  = 'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-black/50 dark:focus-visible:ring-white/40'
const EASE: [number, number, number, number] = [0.23, 1, 0.32, 1]
</script>

<template>
  <motion.div
    :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
    class="flex items-center gap-1"
    :exit="{ opacity: 0, filter: 'blur(2px)' }"
    :initial="{ opacity: 0, y: 4, filter: 'blur(2px)' }"
    :transition="{ duration: 0.2, ease: EASE }"
  >
    <button
      :class="cn(
        'flex h-7 items-center gap-1 rounded-full px-2 text-black/60 text-xs transition-colors duration-150 hover:bg-black/5 hover:text-black dark:text-white/60 dark:hover:bg-white/5 dark:hover:text-white',
        ACTION_FOCUS,
      )"
      type="button"
      @click="$emit('discard')"
    >
      <X aria-hidden="true" class="size-3.5" />
      Discard
    </button>
    <button
      :class="cn(
        'flex h-7 items-center gap-1 rounded-full bg-black px-2.5 text-white text-xs shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.16)] transition-colors duration-150 hover:bg-black/80 dark:bg-white dark:text-black dark:hover:bg-white/80',
        ACTION_FOCUS,
      )"
      type="button"
      @click="$emit('send')"
    >
      Send
      <ArrowUp aria-hidden="true" class="size-3.5" />
    </button>
  </motion.div>
</template>
