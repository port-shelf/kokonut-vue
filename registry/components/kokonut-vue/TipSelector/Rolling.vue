<!--
  Rolling: a money amount whose digits roll, up when it grows and down when it shrinks. Columns are keyed from the right, so cents stay over cents.
  Ported from the Rolling helper in Kokonut UI's tip-selector (https://kokonutui.com/docs/inputs/tip-selector, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed, ref, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT, fmt } from './tip'

const props = defineProps<{
  /** The amount to show. */
  value: number
  /** Currency sign drawn before the amount. */
  currency: string
  /** Turns the roll into an instant swap. */
  reduceMotion: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}>()

const direction = ref(1)
// Pre-flush: the new direction is set before this render, as upstream does while rendering.
watch(() => props.value, (next, last) => {
  direction.value = next > last ? 1 : -1
})

const text = computed(() => fmt(props.value, props.currency))
const chars = computed(() => [...text.value].map((char, i, all) => ({ char, column: all.length - i })))
</script>

<template>
  <span :class="cn('inline-flex tabular-nums', props.class)">
    <span class="sr-only">{{ text }}</span>
    <span
      v-for="item in chars"
      :key="item.column"
      aria-hidden="true"
      class="relative inline-block overflow-hidden"
    >
      <AnimatePresence
        :custom="direction"
        :initial="false"
        mode="popLayout"
      >
        <motion.span
          :key="item.char"
          :animate="{ y: '0%', opacity: 1 }"
          class="inline-block"
          :exit="{ y: `${-70 * direction}%`, opacity: 0 }"
          :initial="{ y: `${70 * direction}%`, opacity: 0 }"
          :transition="reduceMotion
            ? { duration: 0 }
            : { duration: 0.22, ease: EASE_OUT, delay: item.column * 0.01 }"
        >
          {{ item.char }}
        </motion.span>
      </AnimatePresence>
    </span>
  </span>
</template>
