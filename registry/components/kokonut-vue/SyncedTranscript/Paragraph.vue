<!--
  One paragraph of the transcript. Only the paragraph holding the spoken word re-renders as time moves.
  Part of the port of Kokonut UI's synced-transcript (https://kokonutui.com/docs/media/synced-transcript, MIT).
-->
<script setup lang="ts">
import type { Word } from './defaults'
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  words: Word[]
  /** The spoken word's global index. */
  active: number
}>()
</script>

<template>
  <span
    v-for="word in words"
    :key="word.index"
    :class="cn(
      'transition-colors duration-150 ease-out',
      word.index <= active
        ? 'text-zinc-900 dark:text-zinc-100'
        : 'text-zinc-500 dark:text-zinc-400',
    )"
    :data-index="word.index"
  >{{ `${word.text} ` }}</span>
</template>
