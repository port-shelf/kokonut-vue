<!--
  BoardingFlap: a value where only the characters that changed roll over, one after another, like a departures board updating one slot.
  Part of BoardingPass, ported from Kokonut UI's boarding-pass (https://kokonutui.com/docs/cards/boarding-pass, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed, shallowRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT } from './boarding'

const props = defineProps<{
  /** The text to show; characters that differ from the last value roll over. */
  value: string
  /** Skip the roll and swap instantly. */
  reduceMotion: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}>()

// Remembers the value before the last change.
const was = shallowRef<string | null>(null)
watch(() => props.value, (_now, old) => {
  was.value = old
})

const chars = computed(() => {
  let changed = 0
  return [...props.value].map((char, i) => {
    const moved = was.value !== null && was.value[i] !== char
    const order = moved ? changed++ : 0
    return { char, order, key: `${i}-${props.value.length}` }
  })
})
</script>

<template>
  <span :class="cn('inline-flex', props.class)">
    <span class="sr-only">{{ value }}</span>
    <span
      v-for="c in chars"
      :key="c.key"
      aria-hidden="true"
      class="relative inline-block overflow-hidden"
    >
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.span
          :key="c.char"
          :animate="{ y: '0%', opacity: 1 }"
          class="inline-block whitespace-pre"
          :exit="{ y: '100%', opacity: 0 }"
          :initial="{ y: '-100%', opacity: 0 }"
          :transition="reduceMotion
            ? { duration: 0 }
            : { duration: 0.32, delay: c.order * 0.06, ease: EASE_OUT }"
        >{{ c.char }}</motion.span>
      </AnimatePresence>
    </span>
  </span>
</template>
