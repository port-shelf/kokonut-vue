<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Stat from './Stat.vue'

const BARS = [38, 52, 44, 61, 57, 72, 66, 80, 74, 88, 69, 92]
</script>

<template>
  <div class="flex h-full flex-col gap-4">
    <div class="grid grid-cols-3 gap-2">
      <Stat label="Requests" value="24.1k" />
      <Stat label="Errors" value="0.12%" />
      <Stat label="p95" value="182 ms" />
    </div>
    <div aria-hidden="true" class="flex h-24 items-end gap-1.5">
      <span
        v-for="(h, i) in BARS"
        :key="`bar-${i}`"
        :class="cn(
          'flex-1 rounded-sm',
          i === BARS.length - 1
            ? 'bg-zinc-900 dark:bg-zinc-100'
            : 'bg-zinc-200 dark:bg-zinc-800',
        )"
        :style="{ height: `${h}%` }"
      />
    </div>
  </div>
</template>
