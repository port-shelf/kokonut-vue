<!--
  An odometer: each digit is a 0-9 strip in a one-digit window, moved with
  translateY. Columns are keyed from the right so a changing length keeps
  them aligned, and the right-most column moves first.
-->
<script setup lang="ts">
import { computed } from 'vue'
import { DIGIT_ROLL_MS, DIGIT_STAGGER_MS, EASE_OUT_CSS } from './defaults'

const props = defineProps<{
  /** The formatted amount; digits roll, other characters stay put. */
  value: string
}>()

const DIGITS = '0123456789'.split('')

const columns = computed(() => {
  const chars = Array.from(props.value)
  return chars.map((char, index) => {
    const fromRight = chars.length - index
    const digit = Number.parseInt(char, 10)
    return Number.isNaN(digit)
      ? { key: `s-${fromRight}`, char, digit: null, fromRight }
      : { key: `d-${fromRight}`, char, digit, fromRight }
  })
})
</script>

<template>
  <span aria-hidden="true" class="inline-flex select-none tabular-nums">
    <template v-for="column in columns" :key="column.key">
      <span v-if="column.digit === null">{{ column.char }}</span>
      <span v-else class="relative inline-block h-[1lh] overflow-hidden">
        <!-- Sizes the window to one digit. -->
        <span class="invisible">0</span>
        <!-- Reduced motion is handled in CSS, so the server and the client render the same markup. -->
        <span
          class="absolute inset-x-0 top-0 flex flex-col motion-reduce:transition-none!"
          :style="{
            transform: `translateY(${-column.digit * 10}%)`,
            transition: `transform ${DIGIT_ROLL_MS}ms ${EASE_OUT_CSS} ${(column.fromRight - 1) * DIGIT_STAGGER_MS}ms`,
          }"
        >
          <span v-for="n in DIGITS" :key="n" class="h-[1lh]">{{ n }}</span>
        </span>
      </span>
    </template>
  </span>
</template>
