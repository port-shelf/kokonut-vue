<!--
  SendButton: Send, then a ring that drains while the undo window is open.
  Ported from the SendButton helper in Kokonut UI's ai-send (https://kokonutui.com/docs/ai/ai-send, MIT).
-->
<script setup lang="ts">
import { SendHorizontal } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT, RING } from './utils'

defineProps<{
  /** The undo window is open or the send is in flight. */
  pending: boolean
  /** The draft is still being written. */
  disabled: boolean
  /** Seconds left in the undo window. */
  left: number
  /** Length of the undo window, in seconds. */
  total: number
}>()

const emit = defineEmits<{
  /** The button was pressed. */
  send: []
}>()

const button = useTemplateRef<HTMLButtonElement>('button')
defineExpose({
  /** Moves focus to the button. */
  focus: (): void => button.value?.focus(),
})
</script>

<template>
  <button
    ref="button"
    :class="cn(
      'group/send flex h-8 min-w-[84px] items-center justify-center gap-2 rounded-full px-3.5 font-medium text-[13px] outline-hidden transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-blue-500 dark:focus-visible:ring-offset-zinc-900',
      disabled && !pending && 'opacity-50',
      pending
        ? 'bg-zinc-100 text-zinc-700 dark:bg-white/[0.08] dark:text-zinc-200'
        : 'bg-blue-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_1px_2px_rgb(29_78_216/0.35)] hover:bg-blue-700 active:bg-blue-800 dark:bg-blue-600 dark:active:bg-blue-800 dark:hover:bg-blue-700',
    )"
    :disabled="pending || disabled"
    type="button"
    @click="emit('send')"
  >
    <AnimatePresence :initial="false" mode="popLayout">
      <motion.span
        v-if="pending"
        key="pending"
        :animate="{ opacity: 1 }"
        class="flex items-center gap-2"
        :exit="{ opacity: 0 }"
        :initial="{ opacity: 0 }"
        :transition="{ duration: 0.15 }"
      >
        <span class="relative flex size-5 items-center justify-center">
          <svg
            aria-hidden="true"
            class="absolute inset-0 -rotate-90"
            viewBox="0 0 20 20"
          >
            <circle
              class="stroke-zinc-300 dark:stroke-zinc-600"
              cx="10"
              cy="10"
              fill="none"
              r="8"
              stroke-width="1.75"
            />
            <motion.circle
              :animate="{ strokeDashoffset: RING }"
              class="stroke-blue-600 dark:stroke-blue-400"
              cx="10"
              cy="10"
              fill="none"
              :initial="{ strokeDashoffset: 0 }"
              r="8"
              :stroke-dasharray="RING"
              stroke-linecap="round"
              stroke-width="1.75"
              tabindex="-1"
              :transition="{ duration: total, ease: 'linear' }"
            />
          </svg>
          <span class="relative overflow-hidden font-mono text-[10.5px] tabular-nums">
            <AnimatePresence :initial="false" mode="popLayout">
              <motion.span
                :key="left"
                :animate="{ y: 0, opacity: 1 }"
                class="block"
                :exit="{ y: -6, opacity: 0 }"
                :initial="{ y: 6, opacity: 0 }"
                :transition="{ duration: 0.2, ease: EASE_OUT }"
              >
                {{ left > 0 ? left : '' }}
              </motion.span>
            </AnimatePresence>
          </span>
        </span>
        Sending
      </motion.span>
      <motion.span
        v-else
        key="send"
        :animate="{ opacity: 1 }"
        class="flex items-center gap-1.5"
        :exit="{ opacity: 0 }"
        :initial="{ opacity: 0 }"
        :transition="{ duration: 0.15 }"
      >
        Send
        <!-- Leans forward on hover, as if about to go. -->
        <SendHorizontal
          aria-hidden="true"
          class="size-3.5 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/send:translate-x-0.5 motion-reduce:transition-none"
        />
      </motion.span>
    </AnimatePresence>
  </button>
</template>
