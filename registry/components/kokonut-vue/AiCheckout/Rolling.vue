<!--
  Rolling: text that rolls when it changes, up when the number grows and down when it shrinks.
  Ported from the Rolling helper in Kokonut UI's ai-checkout (https://kokonutui.com/docs/ai/ai-checkout, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed, ref, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT } from './utils'

const props = defineProps<{
  /** The text to show. Its number decides which way it rolls. */
  value: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}>()

const NON_NUMBER = /[^0-9.]/g
const ROLL = {
  enter: (dir: number) => ({
    y: `${60 * dir}%`,
    opacity: 0,
    filter: 'blur(2px)',
  }),
  exit: (dir: number) => ({
    y: `${-60 * dir}%`,
    opacity: 0,
    filter: 'blur(2px)',
  }),
}

const amount = computed(() => Number.parseFloat(props.value.replace(NON_NUMBER, '')) || 0)
const dir = ref(1)
// Pre-flush: the direction is set before the render that shows the new value.
watch(amount, (next, last) => {
  dir.value = next < last ? -1 : 1
})
</script>

<template>
  <span :class="cn('relative inline-flex overflow-hidden tabular-nums', props.class)">
    <AnimatePresence :custom="dir" :initial="false" mode="popLayout">
      <motion.span
        :key="value"
        :animate="{ y: 0, opacity: 1, filter: 'blur(0px)' }"
        :custom="dir"
        exit="exit"
        initial="enter"
        :transition="{ duration: 0.22, ease: EASE_OUT }"
        :variants="ROLL"
      >{{ value }}</motion.span>
    </AnimatePresence>
  </span>
</template>
