<!--
  TaskIcon: the icon at the start of a task row: a spinner or progress ring, a check, or an alert.
  Ported from the TaskIcon helper in Kokonut UI's status-island (https://kokonutui.com/docs/navigation/status-island, MIT).
-->
<script setup lang="ts">
import type { IslandTask } from '.'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT } from './island'

const props = defineProps<{
  /** The task whose status the icon shows. */
  task: IslandTask
}>()

const known = computed(() => typeof props.task.progress === 'number')
const circumference = 2 * Math.PI * 6
const progress = computed(() => known.value ? Math.min(1, Math.max(0, props.task.progress ?? 0)) : 0.25)
</script>

<template>
  <svg
    v-if="task.status === 'done'"
    aria-hidden="true"
    class="size-4 shrink-0 text-emerald-400"
    fill="none"
    viewBox="0 0 16 16"
  >
    <circle cx="8" cy="8" fill="currentColor" opacity="0.18" r="8" />
    <motion.path
      tabindex="-1"
      :animate="{ pathLength: 1 }"
      d="M4.75 8.25 7 10.5l4.25-4.75"
      :initial="{ pathLength: 0 }"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width="1.75"
      :transition="{ duration: 0.3, ease: [0.23, 1, 0.32, 1] as [number, number, number, number], delay: 0.08 }"
    />
  </svg>
  <svg
    v-else-if="task.status === 'error'"
    aria-hidden="true"
    class="size-4 shrink-0 text-red-400"
    fill="none"
    viewBox="0 0 16 16"
  >
    <circle cx="8" cy="8" fill="currentColor" opacity="0.18" r="8" />
    <path
      d="M8 4.5v4"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-width="1.75"
    />
    <circle cx="8" cy="11.25" fill="currentColor" r="1" />
  </svg>
  <svg
    v-else
    aria-hidden="true"
    :class="cn(
      'size-4 shrink-0 -rotate-90',
      !known && 'animate-spin motion-reduce:animate-none',
    )"
    fill="none"
    viewBox="0 0 16 16"
  >
    <circle
      cx="8"
      cy="8"
      r="6"
      stroke="currentColor"
      stroke-opacity="0.18"
      stroke-width="2"
    />
    <circle
      cx="8"
      cy="8"
      r="6"
      stroke="currentColor"
      :stroke-dasharray="circumference"
      :stroke-dashoffset="circumference * (1 - progress)"
      stroke-linecap="round"
      stroke-width="2"
      :style="{ transition: `stroke-dashoffset 250ms ${EASE_OUT}` }"
    />
  </svg>
</template>
