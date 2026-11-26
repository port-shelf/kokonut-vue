<script setup lang="ts">
import { cn } from '@/registry/kokonut-vue/lib/utils'

/** Tap targets for touch screens, which have no Tab key. */
defineProps<{
  /** Whether a suggestion is showing; hidden and inert otherwise. */
  visible: boolean
}>()

const emit = defineEmits<{
  /** Take the whole suggestion. */
  accept: []
  /** Take one word of the suggestion. */
  word: []
}>()
</script>

<template>
  <div
    :class="cn(
      'flex items-center gap-1 px-3 pb-3 text-xs text-zinc-500 transition-opacity duration-150 dark:text-zinc-400',
      !visible && 'pointer-events-none opacity-0',
    )"
  >
    <!-- mousedown is cancelled to keep focus (and the caret) in the text box. -->
    <button
      class="flex items-center gap-1.5 rounded-full px-1.5 py-1 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
      tabindex="-1"
      type="button"
      @click="emit('accept')"
      @mousedown.prevent
    >
      <kbd class="rounded border border-zinc-200 px-1 font-sans text-[10px] dark:border-zinc-800">Tab</kbd>
      Accept
    </button>
    <button
      class="flex items-center gap-1.5 rounded-full px-1.5 py-1 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
      tabindex="-1"
      type="button"
      @click="emit('word')"
      @mousedown.prevent
    >
      <kbd class="rounded border border-zinc-200 px-1 font-sans text-[10px] dark:border-zinc-800">→</kbd>
      Word
    </button>
    <span class="ml-1 hidden sm:inline">
      <kbd class="rounded border border-zinc-200 px-1 font-sans text-[10px] dark:border-zinc-800">Esc</kbd> Dismiss
    </span>
  </div>
</template>
