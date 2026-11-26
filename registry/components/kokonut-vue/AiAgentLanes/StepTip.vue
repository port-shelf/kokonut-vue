<script setup lang="ts">
import type { CSSProperties } from 'vue'
import type { PlacedStep } from './utils'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { EASE_OUT, formatTime, TOOL_NAME } from './utils'

const props = defineProps<{
  /** The step the tip describes. */
  step: PlacedStep
  /** Seconds into the run. */
  now: number
  /** Top offset of the step's lane, in px. */
  top: number
  /** Length of the whole run, in seconds. */
  total: number
}>()

const finished = computed(() => props.now >= props.step.end)
const style = computed<CSSProperties>(() => {
  const mid = (props.step.start + props.step.end) / 2 / props.total
  const anchor: CSSProperties = mid > 0.6
    ? { right: `${(1 - props.step.end / props.total) * 100}%` }
    : { left: `${(props.step.start / props.total) * 100}%` }
  return { ...anchor, top: `${props.top + 4}px` }
})
</script>

<template>
  <motion.div
    :animate="{ opacity: 1, y: 0 }"
    class="pointer-events-none absolute z-20 w-56 -translate-y-full rounded-lg bg-zinc-900 px-3 py-2 text-[12px] text-zinc-300 shadow-lg dark:bg-zinc-800 dark:ring-1 dark:ring-white/10"
    :exit="{ opacity: 0, transition: { duration: 0.08 } }"
    :initial="{ opacity: 0, y: 3 }"
    :style="style"
    :transition="{ duration: 0.14, ease: EASE_OUT }"
  >
    <p class="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
      <span>{{ TOOL_NAME[step.tool] }}</span>
      <span class="font-mono tabular-nums">
        {{ formatTime(Math.min(now, step.end) - step.start) }}
      </span>
    </p>
    <p class="mt-0.5 font-medium text-white">
      {{ step.label }}
    </p>
    <p v-if="step.result" class="mt-1 text-zinc-400">
      {{ finished ? step.result : 'Waiting for results…' }}
    </p>
  </motion.div>
</template>
