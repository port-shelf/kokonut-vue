<!-- Rising bars, filled up to the current effort, like a signal meter. -->
<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  count: number
  level: number
}>()
</script>

<template>
  <span aria-hidden="true" class="flex h-3 items-end gap-[2px]">
    <span
      v-for="i in count"
      :key="i"
      :class="cn(
        'w-[3px] rounded-[1px] transition-colors duration-200',
        i - 1 <= level
          ? 'bg-orange-500 dark:bg-orange-400'
          : 'bg-black/15 dark:bg-white/20',
      )"
      :style="{
        height: `${(i / count) * 100}%`,
        // Bars fill bottom up and empty top down.
        transitionDelay: `${(i - 1 <= level ? i - 1 : count - i) * 30}ms`,
      }"
    />
  </span>
</template>
