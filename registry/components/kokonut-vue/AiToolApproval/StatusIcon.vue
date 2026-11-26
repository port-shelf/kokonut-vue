<script setup lang="ts">
import type { ToolCallState } from '.'
import { motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT } from './utils'

defineProps<{
  state: ToolCallState
}>()
</script>

<template>
  <svg
    v-if="state === 'approval-responded'"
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
      class="stroke-zinc-700 dark:stroke-zinc-200"
      d="M8 1.75a6.25 6.25 0 0 1 6.25 6.25"
      stroke-linecap="round"
      stroke-width="1.5"
    />
  </svg>
  <svg
    v-else-if="state === 'output-available'"
    aria-hidden="true"
    class="size-3.5 text-emerald-600 dark:text-emerald-400"
    fill="none"
    viewBox="0 0 16 16"
  >
    <motion.path
      tabindex="-1"
      :animate="{ pathLength: 1 }"
      d="M3.5 8.5 6.5 11.5 12.5 4.5"
      :initial="{ pathLength: 0 }"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width="1.75"
      :transition="{ duration: 0.3, ease: EASE_OUT }"
    />
  </svg>
  <svg
    v-else
    aria-hidden="true"
    :class="cn('size-3.5', state === 'output-error' ? 'text-red-500' : 'text-zinc-400')"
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
</template>
