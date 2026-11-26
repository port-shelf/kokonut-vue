<!--
  AI Autocomplete demo: an email reply with an assistant finishing your sentences.
  Ported from Kokonut UI's ai-autocomplete default export (https://kokonutui.com/docs/ai/ai-autocomplete, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import AiAutocomplete from './AiAutocomplete.vue'

export interface AiAutocompleteDemoProps {
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = defineProps<AiAutocompleteDemoProps>()

const START = 'Hi Maya,\n\nThanks for the update on the '
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950',
      props.class,
    )"
  >
    <div class="divide-y divide-zinc-100 border-zinc-200 border-b text-sm dark:divide-zinc-900 dark:border-zinc-800">
      <p class="flex gap-3 px-4 py-2.5">
        <span class="w-14 text-zinc-500 dark:text-zinc-400">To</span>
        <span class="text-zinc-900 dark:text-zinc-100">Maya Chen</span>
      </p>
      <p class="flex gap-3 px-4 py-2.5">
        <span class="w-14 text-zinc-500 dark:text-zinc-400">Subject</span>
        <span class="truncate text-zinc-900 dark:text-zinc-100">Re: Launch review</span>
      </p>
    </div>
    <AiAutocomplete
      :default-value="START"
      label="Reply to Maya"
    />
  </div>
</template>
