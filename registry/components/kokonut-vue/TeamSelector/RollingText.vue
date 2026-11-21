<!--
  RollingText: each character rolls on its own, keyed by its place from the right, so 12 to 13 only moves the last digit and 9 to 10 grows a new tens column.
  Ported from the RollingText helper in Kokonut UI's team-selector (https://kokonutui.com/docs/inputs/team-selector, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { animations } from './team'

const props = defineProps<{
  /** The text to show; each digit rolls in and out by itself. */
  text: string
  /** Signed distance in px the digits travel; the sign is the direction of the latest change. */
  offset: number
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}>()

const LEADING_SYMBOLS = /^\D+/

// A currency sign stays put; only the digits after it roll, so $96 to $108
// grows a column instead of rolling the "$" into a digit.
const prefix = computed(() => props.text.match(LEADING_SYMBOLS)?.[0] ?? '')
const columns = computed(() => [...props.text.slice(prefix.value.length)].map((char, index, all) => ({
  char,
  place: all.length - index,
})))
</script>

<template>
  <span :class="cn('inline-flex tabular-nums', props.class)">
    {{ prefix }}
    <AnimatePresence :custom="offset" :initial="false" mode="popLayout">
      <motion.span
        v-for="{ char, place } in columns"
        :key="`place-${place}`"
        animate="center"
        class="relative inline-flex overflow-hidden"
        :custom="offset"
        exit="exit"
        initial="enter"
        :variants="animations.roll"
      >
        <AnimatePresence :custom="offset" :initial="false" mode="popLayout">
          <motion.span
            :key="char"
            animate="center"
            class="inline-block"
            :custom="offset"
            exit="exit"
            initial="enter"
            :variants="animations.roll"
          >
            {{ char }}
          </motion.span>
        </AnimatePresence>
      </motion.span>
    </AnimatePresence>
  </span>
</template>
