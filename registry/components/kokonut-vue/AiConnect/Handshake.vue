<!--
  Handshake: the line between the two tiles: dashed while it waits, dashes flowing while
  the person approves, then drawn solid green with a check in the middle.
-->
<script setup lang="ts">
import type { Link } from './utils'
import { Check, Lock } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT } from './utils'

const props = defineProps<{
  /** idle while it waits, waiting while the person approves, linked once connected. */
  state: Link
}>()

const waiting = computed(() => props.state === 'waiting')
const linked = computed(() => props.state === 'linked')
</script>

<template>
  <span class="relative mx-2 flex h-10 w-20 items-center justify-center">
    <svg
      aria-hidden="true"
      class="absolute inset-0 h-full w-full"
      fill="none"
      viewBox="0 0 80 40"
    >
      <motion.line
        tabindex="-1"
        :animate="{ strokeDashoffset: waiting ? ([0, -12] as number[]) : 0 }"
        class="stroke-zinc-300 dark:stroke-zinc-600"
        :initial="{ strokeDashoffset: 0 }"
        stroke-dasharray="3 3"
        stroke-linecap="round"
        stroke-width="1.5"
        :transition="waiting
          ? {
            duration: 0.6,
            ease: 'linear',
            repeat: Number.POSITIVE_INFINITY,
          }
          : { duration: 0 }"
        x1="2"
        x2="78"
        y1="20"
        y2="20"
      />
      <motion.line
        tabindex="-1"
        :animate="{
          pathLength: linked ? 1 : 0,
          opacity: linked ? 1 : 0,
        }"
        class="stroke-emerald-500"
        :initial="false"
        stroke-linecap="round"
        stroke-width="1.5"
        :transition="{ duration: 0.45, ease: EASE_OUT }"
        x1="2"
        x2="78"
        y1="20"
        y2="20"
      />
    </svg>
    <span
      :class="cn(
        'relative flex size-6 items-center justify-center rounded-full ring-1 transition-colors duration-300',
        linked
          ? 'bg-emerald-500 text-white ring-emerald-500'
          : 'bg-white text-zinc-500 ring-black/10 dark:bg-zinc-900 dark:text-zinc-400 dark:ring-white/15',
      )"
    >
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.span
          :key="linked ? 'check' : 'lock'"
          :animate="{ opacity: 1, scale: 1 }"
          :exit="{ opacity: 0, scale: 0.5 }"
          :initial="{ opacity: 0, scale: 0.5 }"
          :transition="{ type: 'spring', stiffness: 500, damping: 28 }"
        >
          <Check v-if="linked" aria-hidden="true" class="size-3" :stroke-width="3" />
          <Lock v-else aria-hidden="true" class="size-3" />
        </motion.span>
      </AnimatePresence>
    </span>
  </span>
</template>
