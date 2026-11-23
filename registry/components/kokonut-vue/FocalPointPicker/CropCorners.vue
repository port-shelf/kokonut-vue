<!-- Thin L-shaped crop marks, like a viewfinder, at the corners of the parent. -->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { CORNERS } from './defaults'

defineProps<{
  /** Extra classes merged onto the wrapper. */
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <span aria-hidden="true" :class="cn('pointer-events-none absolute', $props.class)">
    <span
      v-for="corner in CORNERS"
      :key="corner"
      :class="cn(
        'absolute size-2.5 border-white drop-shadow-[0_0_1px_rgb(0_0_0/0.6)]',
        corner,
      )"
    />
  </span>
</template>
