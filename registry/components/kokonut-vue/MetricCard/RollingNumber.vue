<!-- Each digit rolls on its own wheel; separators sit still. Part of MetricCard, ported from Kokonut UI's metric-card (https://kokonutui.com/docs/cards/metric-card, MIT). -->
<script setup lang="ts">
import { computed } from 'vue'
import { DIGITS } from './metric'

const props = defineProps<{
  /** The formatted number to show. */
  value: string
}>()

const DIGIT = /\d/
const chars = computed(() => props.value.split(''))
</script>

<template>
  <span aria-hidden="true" class="inline-flex tabular-nums">
    <!-- Keyed from the right, so units stay put when the length changes. -->
    <template v-for="(char, i) in chars" :key="DIGIT.test(char) ? `d${chars.length - i}` : `s${chars.length - i}`">
      <span v-if="!DIGIT.test(char)">{{ char }}</span>
      <span v-else class="relative inline-block h-[1em] overflow-hidden leading-none">
        <span class="invisible">0</span>
        <span
          class="absolute inset-x-0 top-0 flex flex-col transition-transform duration-[380ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
          :style="{ transform: `translateY(-${Number(char) * 10}%)` }"
        >
          <span v-for="d in DIGITS" :key="d" class="block h-[1em] leading-none">{{ d }}</span>
        </span>
      </span>
    </template>
  </span>
</template>
