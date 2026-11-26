<script setup lang="ts">
import type { AgentStepStatus } from '.'
import { AnimatePresence, motion } from 'motion-v'
import { EASE_OUT } from './utils'

defineProps<{
  status: AgentStepStatus
}>()
</script>

<template>
  <span class="relative flex size-4 shrink-0 items-center justify-center">
    <AnimatePresence :initial="false" mode="popLayout">
      <motion.span
        :key="status"
        :animate="{ opacity: 1, filter: 'blur(0px)' }"
        class="absolute inset-0 flex items-center justify-center"
        :exit="{ opacity: 0, filter: 'blur(2px)' }"
        :initial="{ opacity: 0, filter: 'blur(2px)' }"
        :transition="{ duration: 0.18, ease: EASE_OUT }"
      >
        <span v-if="status === 'pending'" class="size-1.5 rounded-full bg-zinc-300 dark:bg-zinc-600" />
        <svg
          v-if="status === 'running'"
          aria-hidden="true"
          class="size-3.5 motion-safe:animate-spin"
          fill="none"
          style="animation-duration: 0.8s"
          viewBox="0 0 16 16"
        >
          <circle
            class="stroke-zinc-200 dark:stroke-zinc-700"
            cx="8"
            cy="8"
            r="6.25"
            stroke-width="1.5"
          />
          <path
            class="stroke-emerald-600 dark:stroke-emerald-400"
            d="M8 1.75a6.25 6.25 0 0 1 6.25 6.25"
            stroke-linecap="round"
            stroke-width="1.5"
          />
        </svg>
        <svg
          v-if="status === 'done'"
          aria-hidden="true"
          class="size-3.5 text-emerald-600 dark:text-emerald-400"
          fill="none"
          viewBox="0 0 16 16"
        >
          <!-- The check draws itself once, from the short stroke out. -->
          <motion.path
            tabindex="-1"
            :animate="{ pathLength: 1 }"
            d="M3.5 8.5 6.5 11.5 12.5 4.5"
            :initial="{ pathLength: 0 }"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="1.75"
            :transition="{ duration: 0.3, ease: EASE_OUT, delay: 0.05 }"
          />
        </svg>
        <svg
          v-if="status === 'error'"
          aria-hidden="true"
          class="size-3.5 text-red-500"
          fill="none"
          viewBox="0 0 16 16"
        >
          <path
            d="M4.5 4.5l7 7m0-7-7 7"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-width="1.75"
          />
        </svg>
      </motion.span>
    </AnimatePresence>
  </span>
</template>
