<!--
  AlertButton: the pill buttons under the message (Retry, Deploy, Hide checks).
  Ported from the AlertButton helper in Kokonut UI's inline-alert (https://kokonutui.com/docs/feedback/inline-alert, MIT).
-->
<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** Filled dark pill for the main action. */
  primary?: boolean
}>()

const emit = defineEmits<{
  /** Called when the button is pressed. */
  click: []
}>()
</script>

<template>
  <button
    :class="cn(
      'flex h-8 items-center gap-1.5 rounded-full px-3 font-medium text-[12.5px] outline-hidden transition-colors duration-150 focus-visible:ring-2',
      primary
        ? 'bg-zinc-900 text-white hover:bg-zinc-800 focus-visible:ring-zinc-500 active:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:active:bg-zinc-300 dark:hover:bg-zinc-200'
        : 'bg-black/5 hover:bg-black/10 focus-visible:ring-zinc-500 active:bg-black/15 dark:bg-white/10 dark:focus-visible:ring-zinc-400 dark:active:bg-white/20 dark:hover:bg-white/15',
    )"
    type="button"
    @click="emit('click')"
  >
    <slot />
  </button>
</template>
