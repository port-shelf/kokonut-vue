<!--
  StatusIcon: one ring that spins while working, closes when done, then draws the mark.
  Ported from the StatusIcon helper in Kokonut UI's promise-toast (https://kokonutui.com/docs/feedback/promise-toast, MIT).
-->
<script setup lang="ts">
import type { ToastStatus } from './usePromiseToast'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'

const props = defineProps<{
  /** Which state of the task to draw. */
  status: ToastStatus
}>()

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]

const ICON_TONE: Record<ToastStatus, string> = {
  loading: 'text-zinc-400 dark:text-zinc-500',
  success: 'text-emerald-500',
  error: 'text-rose-500',
}

// motion-v listens for focus on every motion element, and Chrome makes an SVG
// element with a focus listener a tab stop, so the ring and its marks would
// each take a Tab press. tabindex="-1" takes them out of the Tab order.
const working = computed(() => props.status === 'loading')
const spin = computed(() => working.value
  ? { duration: 0.9, ease: 'linear' as const, repeat: Number.POSITIVE_INFINITY }
  : { duration: 0 })
</script>

<template>
  <span
    :class="cn(
      'relative flex size-8 shrink-0 items-center justify-center transition-colors duration-300',
      ICON_TONE[status],
    )"
  >
    <motion.svg
      :animate="working ? { rotate: 360 } : { rotate: 0 }"
      aria-hidden="true"
      class="size-8"
      fill="none"
      tabindex="-1"
      :transition="spin"
      viewBox="0 0 32 32"
    >
      <motion.circle
        :animate="{ pathLength: working ? 0.3 : 1 }"
        tabindex="-1"
        :cx="16"
        :cy="16"
        :initial="false"
        :r="13"
        stroke="currentColor"
        stroke-linecap="round"
        :stroke-width="2.5"
        :style="{ rotate: -90, transformOrigin: '16px 16px' }"
        :transition="{ duration: 0.35, ease: EASE_OUT }"
      />
    </motion.svg>
    <svg
      aria-hidden="true"
      class="absolute inset-0 size-8"
      fill="none"
      viewBox="0 0 32 32"
    >
      <AnimatePresence :initial="false">
        <motion.path
          v-if="status === 'success'"
          key="check"
          tabindex="-1"
          :animate="{ pathLength: 1 }"
          d="M10.5 16.5l3.6 3.5 7.4-7.6"
          :exit="{ opacity: 0, transition: { duration: 0.1 } }"
          :initial="{ pathLength: 0 }"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          :stroke-width="2.5"
          :transition="{ duration: 0.25, delay: 0.2, ease: EASE_OUT }"
        />
        <motion.path
          v-if="status === 'error'"
          key="bang"
          tabindex="-1"
          :animate="{ pathLength: 1 }"
          d="M16 10v7.5M16 21.6v.1"
          :exit="{ opacity: 0, transition: { duration: 0.1 } }"
          :initial="{ pathLength: 0 }"
          stroke="currentColor"
          stroke-linecap="round"
          :stroke-width="2.5"
          :transition="{ duration: 0.2, delay: 0.2, ease: EASE_OUT }"
        />
      </AnimatePresence>
    </svg>
  </span>
</template>
