<!--
  CallBand: the tool call itself, in the frame above the access card.
-->
<script setup lang="ts">
import type { Component } from 'vue'
import type { Step } from './utils'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import StateIcon from './StateIcon.vue'
import { EASE_OUT } from './utils'

const props = defineProps<{
  /** Where the card is. */
  step: Step
  /** The app's name. */
  app: string
  /** The app's mark. */
  logo: Component
  /** The call's label while it runs. */
  running: string
  /** The call's label once done. */
  done: string
  /** What the call works on. */
  target?: string
  /** Shown on the right once done. */
  result?: string
  /** Why the call failed. */
  error?: string
}>()

const paused = computed(() => props.step === 'blocked' || props.step === 'authorizing')
const via = computed(() => props.step === 'resumed' || props.step === 'done')

const label = computed(() => {
  if (props.step === 'done') {
    return props.done
  }
  if (props.step === 'skipped') {
    return 'Stopped before it ran'
  }
  if (props.step === 'failed') {
    return props.error ?? 'Didn’t finish'
  }
  return props.running
})
</script>

<template>
  <div class="flex h-10 items-center gap-2 px-4 text-[13px]">
    <span class="flex size-4 items-center justify-center text-zinc-900 dark:text-zinc-100">
      <StateIcon :step="step" />
    </span>
    <AnimatePresence :initial="false" mode="popLayout">
      <motion.span
        :key="label"
        :animate="{ opacity: 1, filter: 'blur(0px)' }"
        :class="cn(
          'shrink-0',
          step === 'done' || step === 'skipped'
            ? 'text-zinc-600 dark:text-zinc-400'
            : 'font-medium text-zinc-900 dark:text-zinc-100',
          step === 'failed'
            && 'min-w-0 truncate text-rose-700 dark:text-rose-400',
        )"
        :exit="{ opacity: 0, filter: 'blur(2px)' }"
        :initial="{ opacity: 0, filter: 'blur(2px)' }"
        :transition="{ duration: 0.18 }"
      >
        {{ label }}
      </motion.span>
    </AnimatePresence>
    <span
      v-if="step !== 'skipped' && step !== 'failed' && target"
      class="min-w-0 truncate font-mono text-[11.5px] text-zinc-600 dark:text-zinc-400"
    >{{ target }}</span>
    <span class="ml-auto flex shrink-0 items-center gap-2 pl-2">
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.span
          v-if="paused"
          key="paused"
          :animate="{ opacity: 1 }"
          class="text-[12px] text-zinc-600 dark:text-zinc-400"
          :exit="{ opacity: 0 }"
          :initial="{ opacity: 0 }"
        >
          {{ `Needs ${app}` }}
        </motion.span>
        <motion.span
          v-if="via"
          key="via"
          :animate="{ opacity: 1, x: 0 }"
          class="flex items-center gap-1.5 text-[12px]"
          :initial="{ opacity: 0, x: 4 }"
          :transition="{ duration: 0.25, ease: EASE_OUT }"
        >
          <span class="text-zinc-800 dark:text-zinc-200 [&_svg]:size-3.5">
            <component :is="logo" />
          </span>
          <span
            v-if="step === 'done' && result"
            class="font-mono text-zinc-700 dark:text-zinc-300"
          >{{ result }}</span>
        </motion.span>
      </AnimatePresence>
    </span>
  </div>
</template>
