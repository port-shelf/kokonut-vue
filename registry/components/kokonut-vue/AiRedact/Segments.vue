<!--
  A message's text, with each placeholder swapping between its value and its chip.
  Ported from the Segments helper in Kokonut UI's ai-redact (https://kokonutui.com/docs/ai/ai-redact, MIT).
-->
<script setup lang="ts">
import type { RedactSegment } from '.'
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { EASE_OUT } from './utils'

const props = withDefaults(defineProps<{
  segments: RedactSegment[]
  /** Show every placeholder as its chip. */
  masked: boolean
  /** Keys never come back into a reply, even on your side. */
  hideSecrets?: boolean
}>(), {
  hideSecrets: false,
})

const items = computed(() => {
  let offset = 0
  let order = 0
  return props.segments.map((segment) => {
    const key = `${offset}`
    offset += typeof segment === 'string' ? segment.length : segment.token.length
    if (typeof segment === 'string') {
      return { key, text: segment, segment: undefined, delay: 0 }
    }
    // Swaps ripple through the message one placeholder at a time.
    const delay = Math.min(order, 6) * 0.06
    order += 1
    return { key, text: '', segment, delay }
  })
})
</script>

<template>
  <template v-for="item in items" :key="item.key">
    <span v-if="item.segment === undefined">{{ item.text }}</span>
    <span v-else class="inline-block">
      <AnimatePresence :initial="false" mode="wait">
        <motion.span
          v-if="masked || (hideSecrets && item.segment.kind === 'secret')"
          key="token"
          :animate="{ opacity: 1, filter: 'blur(0px)' }"
          class="inline-flex translate-y-[-1px] items-center rounded-[5px] bg-zinc-900/[0.07] px-1 align-middle font-mono text-[11px] text-zinc-600 leading-5 dark:bg-white/10 dark:text-zinc-300"
          :exit="{
            opacity: 0,
            filter: 'blur(2px)',
            transition: { duration: 0.12, delay: item.delay, ease: EASE_OUT },
          }"
          :initial="{ opacity: 0, filter: 'blur(2px)' }"
          :transition="{ duration: 0.16, ease: EASE_OUT }"
        >
          {{ item.segment.token }}
        </motion.span>
        <motion.span
          v-else
          key="value"
          :animate="{ opacity: 1, filter: 'blur(0px)' }"
          class="underline decoration-zinc-400/70 decoration-dotted underline-offset-4 dark:decoration-zinc-500"
          :exit="{
            opacity: 0,
            filter: 'blur(2px)',
            transition: { duration: 0.12, delay: item.delay, ease: EASE_OUT },
          }"
          :initial="{ opacity: 0, filter: 'blur(2px)' }"
          :title="`Sent as ${item.segment.token}`"
          :transition="{ duration: 0.2, ease: EASE_OUT }"
        >
          {{ item.segment.value }}
        </motion.span>
      </AnimatePresence>
    </span>
  </template>
</template>
