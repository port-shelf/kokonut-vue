<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

/** Runs left as dots, so a metered tool reads at a glance. */
defineProps<{
  left: number
  limit: number
}>()
</script>

<template>
  <span
    class="flex shrink-0 items-center gap-0.5"
    :title="left > 0 ? `${left} left today` : 'None left today'"
  >
    <span
      v-for="i in limit"
      :key="i"
      :class="cn(
        'size-1.5 rounded-full',
        i - 1 < left ? 'bg-(--tool)' : 'bg-black/10 dark:bg-white/15',
      )"
    />
  </span>
</template>
