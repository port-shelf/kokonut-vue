<script setup lang="ts">
import { motion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { HEIGHT_SPRING, SWAP_IN, SWAP_OUT } from './utils'

/**
 * Animates to the measured height of its content, so a diff that grows a
 * line at a time glides open instead of stepping, and an expand that starts
 * mid-stream never snaps at the end. Content stays mounted while closed.
 */
const props = defineProps<{
  open: boolean
  id: string
  reduce: boolean
}>()

const inner = useTemplateRef<HTMLDivElement>('inner')
const height = ref(0)
let observer: ResizeObserver | undefined

onMounted(() => {
  const element = inner.value
  if (!element) {
    return
  }
  observer = new ResizeObserver(() => {
    height.value = element.offsetHeight
  })
  observer.observe(element)
})
onBeforeUnmount(() => observer?.disconnect())

const transition = computed(() => props.reduce
  ? { duration: 0 }
  : {
      height: HEIGHT_SPRING,
      opacity: props.open ? SWAP_IN : SWAP_OUT,
    })
</script>

<template>
  <motion.div
    :id="id"
    :animate="{ height: open ? height : 0, opacity: open ? 1 : 0 }"
    class="overflow-hidden"
    :initial="false"
    :inert="open ? undefined : true"
    :transition="transition"
  >
    <div ref="inner">
      <slot />
    </div>
  </motion.div>
</template>
