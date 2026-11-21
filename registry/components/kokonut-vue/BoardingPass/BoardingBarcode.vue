<!--
  BoardingBarcode: a barcode drawn from the passenger and flight, so each pass gets its own.
  Part of BoardingPass, ported from Kokonut UI's boarding-pass (https://kokonutui.com/docs/cards/boarding-pass, MIT).
-->
<script setup lang="ts">
import { computed } from 'vue'
import { barcodeBars } from './boarding'

const props = defineProps<{
  /** Text the bars are derived from. */
  seed: string
}>()

const bars = computed(() => barcodeBars(props.seed))
</script>

<template>
  <svg
    aria-hidden="true"
    class="h-10 w-full text-zinc-900 dark:text-zinc-100"
    preserveAspectRatio="none"
    viewBox="0 0 200 40"
  >
    <rect
      v-for="b in bars"
      :key="b.x"
      fill="currentColor"
      height="40"
      :width="b.w"
      :x="b.x"
    />
  </svg>
</template>
