<!-- Two symbols in one cell, crossfading, so the amount never shifts. -->
<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** Symbol shown before the conversion. */
  from: string
  /** Symbol shown after the conversion. */
  to: string
  /** Whether the `to` symbol is the one visible. */
  showTo: boolean
}>()

const face = 'col-start-1 row-start-1 text-right transition-[opacity,filter] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-[opacity]'
</script>

<template>
  <span aria-hidden="true" class="inline-grid">
    <span :class="cn(face, showTo && 'opacity-0 blur-[3px]')">{{ from }}</span>
    <span :class="cn(face, !showTo && 'opacity-0 blur-[3px]')">{{ to }}</span>
  </span>
</template>
