<!-- Label and value pair used by the demo ticket faces of Card Flip. -->
<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** Small caption above the value. */
  label: string
  /** The value shown under the caption. */
  value: string
  /** Spans both columns of the grid when true. */
  wide?: boolean
}>()
</script>

<template>
  <div :class="cn(wide && 'col-span-2')">
    <dt class="text-[11px] text-zinc-500 dark:text-zinc-400">
      {{ label }}
    </dt>
    <dd class="font-medium text-sm">
      {{ value }}
    </dd>
  </div>
</template>
