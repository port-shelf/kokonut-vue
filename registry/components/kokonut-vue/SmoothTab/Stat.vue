<script setup lang="ts">
defineProps<{
  /** Small caption above the value. */
  label: string
  /** The figure shown under the caption. */
  value: string
}>()
</script>

<template>
  <div class="rounded-lg bg-zinc-100 px-3 py-2.5 dark:bg-zinc-900">
    <p class="text-[11px] text-zinc-600 dark:text-zinc-400">
      {{ label }}
    </p>
    <p class="mt-0.5 font-medium text-sm text-zinc-900 tabular-nums dark:text-zinc-100">
      {{ value }}
    </p>
  </div>
</template>
