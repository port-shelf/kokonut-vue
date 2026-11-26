<!--
  The footer chips for each swapped word, with Reset when more than one changed.
  Ported from the EditChips helper in Kokonut UI's ai-token-alternatives (https://kokonutui.com/docs/ai/ai-token-alternatives, MIT).
-->
<script setup lang="ts">
import type { TokenSlot } from '.'
import { RotateCcw, X } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { EASE_OUT } from './utils'

defineProps<{
  edits: TokenSlot[]
  choice: Record<string, string>
}>()

const emit = defineEmits<{
  revert: [slot: TokenSlot]
  reset: []
}>()
</script>

<template>
  <AnimatePresence :initial="false" mode="popLayout">
    <motion.span
      v-for="slot in edits"
      :key="slot.id"
      :animate="{ opacity: 1 }"
      class="flex h-6 items-center gap-1 rounded-full bg-zinc-100 pr-1 pl-2 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
      :exit="{ opacity: 0 }"
      :initial="{ opacity: 0 }"
      layout
      :transition="{ duration: 0.18, ease: EASE_OUT }"
    >
      <span class="text-zinc-600 line-through decoration-zinc-400/70 dark:text-zinc-400">
        {{ slot.options[0].text }}
      </span>
      <span class="font-medium text-zinc-900 dark:text-zinc-100">
        {{ choice[slot.id] }}
      </span>
      <button
        :aria-label="`Back to ${slot.options[0].text}`"
        class="flex size-4 items-center justify-center rounded-full text-zinc-500 outline-hidden transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-100"
        type="button"
        @click="emit('revert', slot)"
      >
        <X aria-hidden="true" class="size-3" />
      </button>
    </motion.span>
  </AnimatePresence>
  <button
    v-if="edits.length > 1"
    class="flex h-6 items-center gap-1 rounded-full px-2 text-[11px] text-zinc-500 outline-hidden transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.07] dark:hover:text-white"
    type="button"
    @click="emit('reset')"
  >
    <RotateCcw aria-hidden="true" class="size-3" />
    Reset
  </button>
</template>
