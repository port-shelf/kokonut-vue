<!--
  One sheet of the book: paper, edge ring and the gutter that curves into the spine.
  Part of Page Flip, ported from Kokonut UI's page-flip (https://kokonutui.com/docs/cards/page-flip, MIT).
-->
<script setup lang="ts">
import type { CSSProperties } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'

withDefaults(defineProps<{
  /** Which half of the book the sheet sits on. */
  side: 'left' | 'right'
  /** The back of a sheet: a shade darker, and mirrored so it reads the right way round once folded. */
  back?: boolean
  /** Inline style, used for the fold's clip and transform. */
  style?: CSSProperties
}>(), { back: false })
</script>

<template>
  <div
    :class="cn(
      '@container absolute top-0 h-full w-1/2 origin-top-left overflow-hidden text-zinc-900 dark:text-zinc-100',
      // The back of a sheet is a shade darker, so a fold reads as paper.
      back
        ? 'bg-[#f1efe9] dark:bg-zinc-800'
        : 'bg-[#fbfaf7] dark:bg-zinc-900',
      side === 'left'
        ? 'left-0 rounded-l-sm shadow-[inset_-1px_0_0_rgb(0_0_0/0.06)]'
        : 'left-1/2 rounded-r-sm shadow-[inset_1px_0_0_rgb(0_0_0/0.06)]',
      'ring-1 ring-black/5 dark:ring-white/10',
    )"
    :style="style"
  >
    <!-- The back of a page reads the right way round once it's folded over. -->
    <div :class="cn('size-full', back && '-scale-x-100')">
      <div class="size-full">
        <slot />
      </div>
    </div>
    <!-- The gutter: paper curving into the spine. -->
    <span
      aria-hidden="true"
      :class="cn(
        'pointer-events-none absolute inset-y-0 w-[8%] from-black/[0.07] to-transparent dark:from-black/40',
        side === 'left' ? 'right-0 bg-linear-to-l' : 'left-0 bg-linear-to-r',
      )"
    />
  </div>
</template>
