<!--
  One half of a flap, used by Split Flap Text.
  Ported from Kokonut UI's split-flap-text (https://kokonutui.com/docs/texts/split-flap-text, MIT).
-->
<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** The character printed on this half. */
  char: string
  /** Which half of the flap this is. */
  half: 'top' | 'bottom'
}>()
</script>

<template>
  <span
    :class="cn(
      'backface-hidden absolute inset-x-0 h-1/2 overflow-hidden bg-inherit',
      half === 'top'
        ? 'top-0 rounded-t-[0.12em]'
        : 'bottom-0 rounded-b-[0.12em]',
    )"
  >
    <span
      :class="cn(
        'absolute inset-x-0 flex h-[200%] items-center justify-center',
        half === 'top' ? 'top-0' : 'bottom-0',
      )"
    >{{ char }}</span>
  </span>
</template>
