<script setup lang="ts">
import type { AgentStep } from '.'
import { motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import StepIcon from './StepIcon.vue'
import StepLog from './StepLog.vue'
import { EASE_OUT, formatStepTime, LABEL_COLORS } from './utils'
import WaveText from './WaveText.vue'

defineProps<{
  step: AgentStep
  time: number | undefined
  isLast: boolean
}>()
</script>

<template>
  <li class="relative flex gap-3 pt-3.5">
    <!-- The rail between icons fills in as each step completes. -->
    <span
      v-if="!isLast"
      aria-hidden="true"
      class="absolute top-[34px] bottom-[-10px] left-[7.5px] w-px overflow-hidden bg-zinc-200 dark:bg-zinc-800"
    >
      <span
        :class="cn(
          'block h-full w-full origin-top bg-emerald-500/60 transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] dark:bg-emerald-400/50',
          step.status === 'done' ? 'scale-y-100' : 'scale-y-0',
        )"
      />
    </span>
    <StepIcon :status="step.status" />
    <div class="-mt-0.5 min-w-0 flex-1">
      <div class="flex items-baseline gap-2">
        <p
          :class="cn(
            'min-w-0 truncate text-sm transition-colors duration-200',
            LABEL_COLORS[step.status],
          )"
        >
          <template v-if="step.status === 'running'">
            <span class="sr-only">{{ step.label }}</span>
            <span aria-hidden="true">
              <WaveText :text="step.label" />
            </span>
          </template>
          <template v-else>
            {{ step.label }}
          </template>
        </p>
        <motion.span
          v-if="time !== undefined"
          :animate="{ opacity: 1 }"
          class="ml-auto shrink-0 text-xs text-zinc-500 tabular-nums dark:text-zinc-400"
          :initial="{ opacity: 0 }"
          :transition="{ duration: 0.2, ease: EASE_OUT }"
        >
          {{ formatStepTime(time) }}
        </motion.span>
      </div>
      <div v-if="step.status === 'running' && step.detail?.length" class="mt-1">
        <StepLog :lines="step.detail" />
      </div>
    </div>
  </li>
</template>
