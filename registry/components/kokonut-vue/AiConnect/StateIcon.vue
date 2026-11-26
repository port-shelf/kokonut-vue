<!--
  StateIcon: the call's icon in the band, which swaps as the step moves on.
-->
<script setup lang="ts">
import type { Step } from './utils'
import { Check, Pause, X } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import Spinner from './Spinner.vue'
import { EASE_OUT } from './utils'

const props = defineProps<{
  /** Where the card is. */
  step: Step
}>()

const key = computed(() => {
  if (props.step === 'done') {
    return 'done'
  }
  if (props.step === 'blocked' || props.step === 'authorizing' || props.step === 'connected') {
    return 'pause'
  }
  if (props.step === 'failed') {
    return 'failed'
  }
  return props.step === 'skipped' ? 'skip' : 'spin'
})
</script>

<template>
  <AnimatePresence :initial="false" mode="popLayout">
    <motion.span
      :key="key"
      :animate="{ opacity: 1, scale: 1 }"
      class="flex items-center justify-center"
      :exit="{ opacity: 0, scale: 0.6 }"
      :initial="{ opacity: 0, scale: 0.6 }"
      :transition="{ duration: 0.2, ease: EASE_OUT }"
    >
      <Check v-if="key === 'done'" aria-hidden="true" class="size-3.5 text-emerald-600 dark:text-emerald-400" />
      <Pause v-else-if="key === 'pause'" aria-hidden="true" class="size-3 fill-current text-zinc-500 dark:text-zinc-400" />
      <X v-else-if="key === 'failed'" aria-hidden="true" class="size-3.5 text-rose-600 dark:text-rose-400" />
      <span v-else-if="key === 'skip'" class="size-1.5 rounded-full bg-zinc-300 dark:bg-zinc-600" />
      <Spinner v-else />
    </motion.span>
  </AnimatePresence>
</template>
