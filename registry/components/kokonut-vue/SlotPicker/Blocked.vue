<!-- A meeting already in the calendar, or the hours outside the day. -->
<script setup lang="ts">
import type { Span } from './slot'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { HATCH, PX } from './slot'

const props = defineProps<{
  span: Span
  from: number
  label?: string
}>()

const height = computed(() => (props.span[1] - props.span[0]) * PX)
</script>

<template>
  <div
    :class="cn(
      'absolute inset-x-0 overflow-hidden text-zinc-200 dark:text-zinc-800',
      label
        && 'rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900',
    )"
    :style="{
      top: `${(span[0] - from) * PX}px`,
      height: `${height}px`,
      backgroundImage: HATCH,
    }"
  >
    <span
      v-if="label && height >= 20"
      class="absolute top-1 left-2 font-medium text-[10px] text-zinc-500 leading-3 dark:text-zinc-400"
    >
      {{ label }}
    </span>
  </div>
</template>
