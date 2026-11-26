<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { LEGEND_TOOLS, TOOL_DITHER, TOOL_NAME, TOOL_STYLE } from './utils'
</script>

<template>
  <ul class="hidden shrink-0 items-center gap-3 text-[10px] text-zinc-500 sm:flex dark:text-zinc-400">
    <li v-for="tool in LEGEND_TOOLS" :key="tool" class="flex items-center gap-1">
      <span :class="cn('h-2 w-3 rounded-[2px]', TOOL_STYLE[tool])" :style="TOOL_DITHER[tool]" />
      {{ TOOL_NAME[tool] }}
    </li>
  </ul>
</template>
