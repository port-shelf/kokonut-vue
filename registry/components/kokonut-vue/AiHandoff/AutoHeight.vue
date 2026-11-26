<!--
  AutoHeight: eases the card to its content's height when the content swaps.
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { motion } from 'motion-v'
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_DRAWER } from './utils'

const props = defineProps<{
  /** Extra classes merged onto the frame. */
  class?: HTMLAttributes['class']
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
    :class="cn('overflow-hidden', props.class)"
    :initial="false"
    :transition="{ duration: 0.3, ease: EASE_DRAWER }"
  >
    <div ref="inner" class="p-1">
      <slot />
    </div>
  </motion.div>
</template>
