<!--
  BookButton: the primary button, with its label sliding when it turns into a spinner.
  Ported from the BookButton helper in Kokonut UI's ai-schedule (https://kokonutui.com/docs/ai/ai-schedule, MIT).
-->
<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import Spinner from './Spinner.vue'
import { EASE_OUT } from './utils'

defineProps<{
  /** The booking is in flight. */
  busy: boolean
  /** What the button says. */
  label: string
}>()

const emit = defineEmits<{
  /** The button was pressed. */
  click: []
}>()
</script>

<template>
  <button
    class="flex h-9 min-w-[96px] items-center justify-center rounded-full bg-zinc-900 px-4 font-medium text-[13px] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.16)] outline-hidden transition-colors duration-150 hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 active:bg-zinc-700 disabled:cursor-default dark:bg-white dark:text-zinc-900 dark:active:bg-zinc-300 dark:focus-visible:ring-blue-500 dark:focus-visible:ring-offset-zinc-900 dark:hover:bg-zinc-200"
    :disabled="busy"
    type="button"
    @click="emit('click')"
  >
    <AnimatePresence :initial="false" mode="popLayout">
      <motion.span
        :key="busy ? 'busy' : label"
        :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
        class="flex items-center"
        :exit="{ opacity: 0, y: -6, filter: 'blur(2px)' }"
        :initial="{ opacity: 0, y: 6, filter: 'blur(2px)' }"
        :transition="{ duration: 0.18, ease: EASE_OUT }"
      >
        <Spinner v-if="busy" />
        <template v-else>
          {{ label }}
        </template>
      </motion.span>
    </AnimatePresence>
  </button>
</template>
