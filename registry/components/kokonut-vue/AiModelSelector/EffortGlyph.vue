<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

/** Rising bars that fill to the current effort, like a signal meter. */
defineProps<{
  /** How many bars the model's effort track has. */
  count: number
  /** Index of the current effort; bars up to it are filled. */
  level: number
}>()
</script>

<template>
  <span aria-hidden="true" class="flex h-3 items-end gap-[2px]">
    <span
      v-for="(_, i) in count"
      :key="i"
      :class="cn(
        'w-[3px] rounded-[1px] transition-colors duration-200',
        i <= level
          ? 'bg-orange-500 dark:bg-orange-400'
          : 'bg-zinc-300 dark:bg-zinc-600',
      )"
      :style="{
        height: `${((i + 1) / count) * 100}%`,
        // Bars fill bottom up and empty top down.
        transitionDelay: `${(i <= level ? i : count - 1 - i) * 30}ms`,
      }"
    />
  </span>
</template>
