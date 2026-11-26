<script setup lang="ts">
import { Check } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT } from './utils'

defineProps<{
  /** The lane's name. */
  name: string
  /** The first lane, drawn with a solid dot. */
  lead: boolean
  /** This lane's transcript is showing. */
  active: boolean
  /** The lane's first step has begun. */
  started: boolean
  /** The sub-agent has handed back its result. */
  finished: boolean
}>()

const emit = defineEmits<{
  /** Show this lane's transcript. */
  select: []
}>()
</script>

<template>
  <button
    :aria-pressed="active"
    :class="cn(
      '-ml-1.5 flex h-7 max-w-full items-center gap-1.5 rounded-md px-1.5 text-left text-[12px] transition-colors duration-150 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400',
      active
        ? 'bg-zinc-100 font-medium text-zinc-900 dark:bg-white/[0.08] dark:text-zinc-100'
        : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100',
      !started && 'opacity-50',
    )"
    type="button"
    @click="emit('select')"
  >
    <span class="relative flex size-3.5 shrink-0 items-center justify-center">
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.span
          v-if="finished"
          key="done"
          :animate="{ opacity: 1, scale: 1 }"
          class="flex size-3.5 items-center justify-center rounded-full bg-teal-600 text-white dark:bg-teal-500"
          :initial="{ opacity: 0, scale: 0.5 }"
          :transition="{ duration: 0.25, ease: EASE_OUT }"
        >
          <Check aria-hidden="true" class="size-2.5" :stroke-width="3" />
        </motion.span>
        <motion.span
          v-else
          key="dot"
          :class="cn(
            'size-2 rounded-full',
            lead
              ? 'bg-zinc-900 dark:bg-zinc-100'
              : 'ring-[1.5px] ring-zinc-400 ring-inset dark:ring-zinc-500',
          )"
          :exit="{ opacity: 0 }"
        />
      </AnimatePresence>
    </span>
    <span class="truncate">{{ name }}</span>
  </button>
</template>
