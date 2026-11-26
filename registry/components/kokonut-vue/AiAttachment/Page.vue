<script setup lang="ts">
import type { PageState } from './utils'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { CITED_LINE, EASE_OUT, LINES } from './utils'

/** A page thumbnail. A scan line passes over it while it is read. */
const props = defineProps<{
  index: number
  state: PageState
  lit: boolean
  pageMs: number
  reduce: boolean
}>()

const lines = computed(() => (props.index === 0 ? 5 : 7))
const pose = computed(() => ({
  y: props.lit && !props.reduce ? -3 : 0,
  opacity: props.state === 'waiting' ? 0.45 : 1,
}))
</script>

<template>
  <motion.div
    :animate="pose"
    :class="cn(
      'relative flex aspect-[3/4] min-w-0 flex-col gap-[2px] overflow-hidden rounded-[3px] bg-white p-[3px] ring-1 transition-[box-shadow] duration-200 dark:bg-zinc-800',
      state === 'reading' && 'ring-blue-500/60 dark:ring-blue-400/60',
      state !== 'reading'
        && (lit
          ? 'ring-orange-500 dark:ring-orange-400'
          : 'ring-black/[0.1] dark:ring-white/10'),
    )"
    :initial="false"
    :transition="{ duration: 0.25, ease: EASE_OUT }"
  >
    <span
      v-if="index === 0"
      class="mb-[2px] h-[3px] w-3/5 rounded-full bg-zinc-400 dark:bg-zinc-500"
    />
    <span
      v-for="(_, l) in lines"
      :key="l"
      :class="cn(
        'h-[1.5px] rounded-full transition-colors duration-300',
        state === 'waiting'
          ? 'bg-zinc-200 dark:bg-zinc-700'
          : 'bg-zinc-300 dark:bg-zinc-600',
        lit && l === CITED_LINE && 'bg-orange-500 dark:bg-orange-400',
      )"
      :style="{ width: `${LINES[(l + index) % LINES.length]}%` }"
    />
    <motion.span
      v-if="state === 'reading'"
      :animate="{ y: '0%' }"
      class="absolute inset-0 border-blue-500 border-b bg-blue-500/[0.08] dark:border-blue-400 dark:bg-blue-400/10"
      :initial="{ y: '-100%' }"
      :transition="{ duration: pageMs / 1000, ease: 'linear' }"
    />
  </motion.div>
</template>
