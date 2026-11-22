<!--
  CountedText: "Building 12 of 24 pages", following a MotionValue without re-rendering.
  Ported from the Counted helper in Kokonut UI's promise-toast (https://kokonutui.com/docs/feedback/promise-toast, MIT).
-->
<script setup lang="ts">
import type { MotionValue } from 'motion-v'
import type { ToastCount } from './usePromiseToast'
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

const props = defineProps<{
  /** Progress from 0 to 1. */
  work: MotionValue<number>
  /** What is being counted. */
  count: ToastCount
}>()

const span = useTemplateRef<HTMLSpanElement>('span')
let stop: (() => void) | undefined

function text(v: number): string {
  const { count } = props
  return `${count.verb} ${Math.round(v * count.total).toLocaleString('en-US')} of ${count.total.toLocaleString('en-US')} ${count.unit}`
}

// Like a MotionValue child in React: the text node is written directly, so
// each tick of the count skips Vue's render.
onMounted(() => {
  const el = span.value
  if (!el)
    return
  el.textContent = text(props.work.get())
  stop = props.work.on('change', (v) => {
    el.textContent = text(v)
  })
})

onBeforeUnmount(() => stop?.())
</script>

<template>
  <span ref="span" />
</template>
