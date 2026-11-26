<script setup lang="ts">
import { computed } from 'vue'
import { useTweened } from './useTweened'

// A number that counts to its new value, so compacting reads as tokens draining.
const props = defineProps<{
  value: number
  format: (value: number) => string
}>()

const shown = useTweened(() => props.value)
const text = computed(() => props.format(shown.value))
</script>

<template>
  {{ text }}
</template>
