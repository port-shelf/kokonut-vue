<!--
  RollingNumber: a number whose digits roll to their new value.
  Ported from the RollingNumber helper in Kokonut UI's status-island (https://kokonutui.com/docs/navigation/status-island, MIT).
-->
<script setup lang="ts">
import { computed } from 'vue'
import { EASE_OUT } from './island'

const props = defineProps<{
  /** The number to show; each digit rolls on its own. */
  value: number
}>()

const DIGITS = '0123456789'.split('')

// Keyed from the right, so the ones stay the ones when a digit is added.
const places = computed(() => {
  const text = String(props.value)
  return text.split('').map((char, i) => ({ digit: Number(char), place: text.length - i }))
})
</script>

<template>
  <span aria-hidden="true" class="inline-flex tabular-nums">
    <span v-for="{ digit, place } in places" :key="place" class="relative inline-block h-4 overflow-hidden">
      <span
        class="flex flex-col transition-transform duration-200 motion-reduce:transition-none"
        :style="{
          transform: `translateY(${-digit * 10}%)`,
          transitionTimingFunction: EASE_OUT,
        }"
      >
        <span v-for="d in DIGITS" :key="d" class="h-4 leading-4">
          {{ d }}
        </span>
      </span>
    </span>
  </span>
</template>
