<script setup lang="ts">
import type { ToolCall } from '.'

defineProps<{
  input: ToolCall['input']
}>()
</script>

<template>
  <pre
    v-if="typeof input === 'string'"
    class="overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-zinc-50 px-3 py-2.5 font-mono text-[13px] text-zinc-900 leading-relaxed ring-1 ring-black/5 dark:bg-white/5 dark:text-zinc-100 dark:ring-white/10"
  ><span aria-hidden="true" class="select-none text-zinc-500 dark:text-zinc-400">{{ '$ ' }}</span>{{ input }}</pre>
  <dl
    v-else
    class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-lg bg-zinc-50 px-3 py-2.5 text-[13px] ring-1 ring-black/5 dark:bg-white/5 dark:ring-white/10"
  >
    <div v-for="(value, key) in input" :key="key" class="contents">
      <dt class="text-zinc-500 dark:text-zinc-400">
        {{ key }}
      </dt>
      <dd class="min-w-0 truncate font-mono text-zinc-900 dark:text-zinc-100">
        {{ String(value) }}
      </dd>
    </div>
  </dl>
</template>
