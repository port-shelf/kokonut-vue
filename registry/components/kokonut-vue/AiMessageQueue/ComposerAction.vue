<!--
  The composer's one button: Stop while the agent works, Queue when there is a draft to line up, Send otherwise.
  Ported from the ComposerAction helper in Kokonut UI's ai-message-queue (https://kokonutui.com/docs/ai/ai-message-queue, MIT).
-->
<script setup lang="ts">
import { ArrowUp, ListPlus, Square } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { EASE_OUT } from './utils'

const props = defineProps<{
  /** Which button shows. */
  mode: 'stop' | 'queue' | 'send'
  /** The text in the composer. Send and Queue are disabled while it is empty. */
  draft: string
}>()

const emit = defineEmits<{
  /** Called when Send or Queue is pressed. */
  send: []
  /** Called when Stop is pressed. */
  stop: []
}>()

// One layer per mode, each keeping its own mode and disabled state so a leaving layer looks the way it did.
const layer = computed(() => ({ mode: props.mode, empty: !props.draft.trim() }))
</script>

<template>
  <!-- The wrapper fades, so the button's own disabled opacity still shows. -->
  <AnimatePresence :initial="false" mode="popLayout">
    <motion.span
      v-for="l in [layer]"
      :key="l.mode"
      :animate="{ opacity: 1, filter: 'blur(0px)' }"
      class="flex shrink-0"
      :exit="{ opacity: 0, filter: 'blur(2px)' }"
      :initial="{ opacity: 0, filter: 'blur(2px)' }"
      :transition="{ duration: 0.14, ease: EASE_OUT }"
    >
      <button
        v-if="l.mode === 'stop'"
        aria-label="Stop the agent"
        class="flex size-8 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-zinc-700 outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 transition-colors duration-150 hover:bg-zinc-300 active:bg-zinc-400/70 dark:bg-zinc-700 dark:text-zinc-200 dark:active:bg-zinc-500 dark:hover:bg-zinc-600"
        type="button"
        @click="emit('stop')"
      >
        <Square class="size-3 fill-current" />
      </button>
      <button
        v-else
        :aria-label="l.mode === 'queue' ? 'Add to queue' : 'Send'"
        class="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-zinc-900 px-2.5 outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 font-medium text-[12px] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.16)] transition-[background-color,opacity] duration-150 hover:bg-zinc-800 active:bg-zinc-700 disabled:opacity-30 dark:bg-white dark:text-zinc-900 dark:active:bg-zinc-300 dark:hover:bg-zinc-200"
        :disabled="l.empty"
        type="button"
        @click="emit('send')"
      >
        <template v-if="l.mode === 'queue'">
          <ListPlus aria-hidden="true" class="size-3.5" />
          Queue
        </template>
        <ArrowUp v-else aria-hidden="true" class="size-3.5" />
      </button>
    </motion.span>
  </AnimatePresence>
</template>
