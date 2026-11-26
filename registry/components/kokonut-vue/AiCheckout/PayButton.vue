<!--
  Pay folds into a ring while the charge runs, then fills green and draws its check.
-->
<script setup lang="ts">
import type { Status } from './utils'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT, MORPH } from './utils'

const props = defineProps<{
  /** Where the order is: Pay while reviewing, a ring while paying, a check once paid. */
  status: Status
  /** What the button says while reviewing, e.g. "Pay $41.04". */
  label: string
}>()

const emit = defineEmits<{
  /** The user pressed Pay. */
  pay: []
}>()

const round = computed(() => props.status !== 'review')
const paid = computed(() => props.status === 'paid' || props.status === 'receipt')
const name = computed(() => {
  if (round.value) {
    return paid.value ? 'Paid' : 'Paying'
  }
  return props.label
})
</script>

<template>
  <motion.button
    :aria-label="name"
    :class="cn(
      'relative flex h-10 shrink-0 items-center justify-center overflow-hidden font-medium text-[14px] outline-hidden transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400/60 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900',
      round ? 'w-10' : 'px-4',
      paid
        ? 'bg-emerald-600 text-white'
        : 'bg-zinc-900 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.16)] hover:bg-zinc-800 active:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:active:bg-zinc-300 dark:hover:bg-zinc-200',
    )"
    :disabled="round"
    layout
    :style="{ borderRadius: 999 }"
    :transition="{ layout: MORPH }"
    type="button"
    @click="emit('pay')"
  >
    <AnimatePresence :initial="false" mode="popLayout">
      <motion.span
        v-if="status === 'review'"
        key="label"
        :animate="{ opacity: 1 }"
        class="whitespace-nowrap tabular-nums"
        :exit="{ opacity: 0, transition: { duration: 0.08 } }"
        :initial="{ opacity: 0 }"
        layout="position"
      >
        {{ label }}
      </motion.span>
      <motion.svg
        v-if="status === 'paying'"
        key="ring"
        :animate="{ opacity: 1, rotate: 360 }"
        aria-hidden="true"
        class="size-5"
        :exit="{ opacity: 0 }"
        fill="none"
        :initial="{ opacity: 0 }"
        tabindex="-1"
        :transition="{
          opacity: { duration: 0.15, delay: 0.12 },
          rotate: {
            duration: 0.6,
            ease: 'linear',
            repeat: Number.POSITIVE_INFINITY,
          },
        }"
        viewBox="0 0 20 20"
      >
        <circle
          cx="10"
          cy="10"
          opacity="0.25"
          r="8"
          stroke="currentColor"
          stroke-width="2"
        />
        <path
          d="M10 2a8 8 0 0 1 8 8"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-width="2"
        />
      </motion.svg>
      <motion.svg
        v-if="paid"
        key="check"
        aria-hidden="true"
        class="size-5"
        fill="none"
        tabindex="-1"
        viewBox="0 0 20 20"
      >
        <motion.path
          :animate="{ pathLength: 1 }"
          d="M5 10.5l3.2 3.2L15 6.8"
          :initial="{ pathLength: 0 }"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2.2"
          tabindex="-1"
          :transition="{ duration: 0.35, ease: EASE_OUT, delay: 0.1 }"
        />
      </motion.svg>
    </AnimatePresence>
  </motion.button>
</template>
