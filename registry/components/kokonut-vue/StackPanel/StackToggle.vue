<!--
  The switch drawn on a Stack Panel row that has `checked`.
  Ported from Kokonut UI's stack-panel (https://kokonutui.com/docs/navigation/stack-panel, MIT).
-->
<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** Whether the switch is on. */
  on: boolean
}>()
</script>

<template>
  <span
    aria-hidden="true"
    :class="cn(
      'relative h-[22px] w-9 shrink-0 rounded-full transition-colors duration-200',
      on ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-zinc-500',
    )"
  >
    <span
      :class="cn(
        'absolute top-0.5 left-0.5 size-[18px] rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] dark:bg-zinc-950',
        on && 'translate-x-3.5',
      )"
    />
  </span>
</template>
