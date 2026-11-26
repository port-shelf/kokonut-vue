<script setup lang="ts">
import Rolling from './Rolling.vue'

defineProps<{
  /** The row's name, e.g. Subtotal. */
  label: string
  /** The row's amount. It rolls when it changes. */
  value: string
}>()
</script>

<template>
  <div class="flex justify-between">
    <dt class="text-zinc-500 dark:text-zinc-400">
      {{ label }}
    </dt>
    <dd class="text-zinc-700 tabular-nums dark:text-zinc-300">
      <Rolling :value="value" />
    </dd>
  </div>
</template>
