<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** Classes for the swatch. */
  swatchClass: string
  /** Text shown next to the swatch. */
  label: string
}>()
</script>

<template>
  <span class="inline-flex items-center gap-1.5">
    <span :class="cn('size-3 rounded-t-[4px] rounded-b-[2px]', swatchClass)" />
    {{ label }}
  </span>
</template>
