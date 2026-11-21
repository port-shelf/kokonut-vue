<!--
  Ticks: one hairline per percent on the tape; every fifth, and every marked shortcut, is taller.
  Ported from the Ticks helper in Kokonut UI's tip-selector (https://kokonutui.com/docs/inputs/tip-selector, MIT).
-->
<script setup lang="ts">
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { TICK } from './tip'

const props = defineProps<{
  /** The far end of the tape, in percent. */
  max: number
  /** Percents that get a tall tick. */
  percents: number[]
}>()

const ticks = computed(() => Array.from({ length: props.max + 1 }, (_, i) => i))
</script>

<template>
  <span
    v-for="i in ticks"
    :key="i"
    :class="cn(
      'absolute bottom-7 w-px -translate-x-1/2 rounded-full bg-current',
      i % 5 === 0 || percents.includes(i) ? 'h-6' : 'h-3',
    )"
    :style="{ left: `${i * TICK}px` }"
  />
</template>
