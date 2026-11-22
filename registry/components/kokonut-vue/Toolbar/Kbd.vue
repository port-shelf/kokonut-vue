<!-- The small key cap drawn next to a shortcut, in the tooltip and the flyout. -->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** Extra classes merged onto the key cap. */
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <kbd :class="cn('min-w-4 rounded border border-current/20 px-1 text-center font-mono font-normal text-[10px] leading-4 opacity-70', $props.class)">
    <slot />
  </kbd>
</template>
