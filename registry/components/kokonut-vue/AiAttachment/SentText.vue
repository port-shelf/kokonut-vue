<script setup lang="ts">
import type { MotionValue } from 'motion-v'
import { onBeforeUnmount, ref } from 'vue'
import { mb } from './utils'

/** The bytes sent so far, following the progress value every frame. */
const props = defineProps<{
  progress: MotionValue<number>
  size: number
}>()

function format(p: number): string {
  return `${mb(props.size * p)} of ${mb(props.size)}`
}

const text = ref(format(props.progress.get()))
const stop = props.progress.on('change', (p) => {
  text.value = format(p)
})
onBeforeUnmount(stop)
</script>

<template>
  <span>{{ text }}</span>
</template>
