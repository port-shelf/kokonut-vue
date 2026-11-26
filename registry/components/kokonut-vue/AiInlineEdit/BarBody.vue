<!--
  Grows and shrinks with its content, and crossfades between phases.
  Ported from the BarBody helper in Kokonut UI's ai-inline-edit (https://kokonutui.com/docs/ai/ai-inline-edit, MIT).
-->
<script setup lang="ts">
import type { InlineEditPhase } from '.'
import { AnimatePresence, motion } from 'motion-v'
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { EASE_OUT } from './utils'

defineProps<{
  /** Which look the bar has. A new phase crossfades in. */
  phase: InlineEditPhase
}>()

defineSlots<{
  /** The bar's content. `phase` is the phase this layer was made for, so a layer that is leaving keeps its own content. */
  default: (props: { phase: InlineEditPhase }) => unknown
}>()

const inner = useTemplateRef<HTMLDivElement>('inner')
const height = ref<number | 'auto'>('auto')
let observer: ResizeObserver | undefined

onMounted(() => {
  const el = inner.value
  if (!el) {
    return
  }
  observer = new ResizeObserver(() => {
    height.value = el.offsetHeight
  })
  observer.observe(el)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <motion.div
    :animate="{ height }"
    :initial="false"
    :transition="{ duration: 0.2, ease: EASE_OUT }"
  >
    <div ref="inner">
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.div
          v-for="layer in [phase]"
          :key="layer"
          :animate="{ opacity: 1, filter: 'blur(0px)' }"
          :exit="{ opacity: 0, filter: 'blur(2px)' }"
          :initial="{ opacity: 0, filter: 'blur(2px)' }"
          :transition="{ duration: 0.15, ease: EASE_OUT }"
        >
          <slot :phase="layer" />
        </motion.div>
      </AnimatePresence>
    </div>
  </motion.div>
</template>
