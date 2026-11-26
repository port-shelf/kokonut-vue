<script setup lang="ts">
import type { ToolCallItem } from '.'
import { motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT, failed, iconFor, tintFor } from './utils'

/** The folded stack: one overlapping round icon per call. */
defineProps<{
  calls: ToolCallItem[]
  still: boolean
}>()
</script>

<template>
  <motion.span
    v-for="(call, i) in calls"
    :key="call.id"
    :animate="{ x: 0, opacity: 1 }"
    :class="cn(
      '-ml-1.5 flex size-5 items-center justify-center rounded-full ring-1 first:ml-0',
      failed(call.state)
        ? 'bg-rose-50 text-rose-500 ring-rose-500/30 dark:bg-rose-950'
        : tintFor(call.tool),
    )"
    :initial="still ? false : { x: -6 * i, opacity: 0 }"
    :style="{ zIndex: calls.length - i }"
    :transition="{ duration: 0.3, ease: EASE_OUT }"
  >
    <component :is="call.icon" v-if="call.icon" />
    <component :is="iconFor(call.tool)" v-else class="size-2.5" />
  </motion.span>
</template>
