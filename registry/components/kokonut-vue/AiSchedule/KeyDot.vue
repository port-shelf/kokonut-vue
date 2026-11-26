<!--
  KeyDot: one entry of the colour key under the times.
  Ported from the Key helper in Kokonut UI's ai-schedule (https://kokonutui.com/docs/ai/ai-schedule, MIT).
-->
<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** Classes for the colour swatch. */
  swatch: string
  /** What the colour means. */
  label: string
}>()
</script>

<template>
  <span class="flex items-center gap-1.5 whitespace-nowrap">
    <span :class="cn('h-1 w-2.5 rounded-full', swatch)" />
    {{ label }}
  </span>
</template>
