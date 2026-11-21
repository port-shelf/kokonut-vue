<!-- Demo widget from Kokonut UI's bento-grid (https://kokonutui.com/docs/cards/bento-grid, MIT): checklist with progress. -->
<script setup lang="ts">
import type { WidgetSize } from '.'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { MUTED } from './styles'

const props = defineProps<{
  /** Layout to show, picked from the cell's column span. */
  size: WidgetSize
}>()

const NOTES = [
  { text: 'Draft Q4 roadmap', done: true },
  { text: 'Review onboarding copy', done: true },
  { text: 'Pick pricing experiment', done: true },
  { text: 'Book design review', done: false },
  { text: 'Share hiring plan', done: false },
] as const
const NOTES_DONE = NOTES.filter(note => note.done).length

const list = computed(() => props.size === 'm' ? NOTES.slice(2) : NOTES)
</script>

<template>
  <div v-if="size === 's'" class="flex h-full flex-col justify-end gap-2">
    <p class="font-medium text-sm text-zinc-900 dark:text-zinc-100">
      Q4 planning
    </p>
    <p :class="cn(MUTED, 'text-xs')">
      {{ NOTES_DONE }} of {{ NOTES.length }} done
    </p>
    <div class="h-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
      <div
        class="h-full rounded-full bg-(--wg-accent)"
        :style="{ width: `${(NOTES_DONE / NOTES.length) * 100}%` }"
      />
    </div>
  </div>
  <ul
    v-else
    :class="cn(
      'grid h-full content-end gap-x-6 gap-y-2 text-xs',
      size === 'l' && 'grid-cols-2',
    )"
  >
    <li v-for="note in list" :key="note.text" class="flex min-w-0 items-center gap-2">
      <span
        :class="cn(
          'flex size-3.5 shrink-0 items-center justify-center rounded-[4px] border',
          note.done
            ? 'border-(--wg-accent) bg-(--wg-accent) text-white dark:text-zinc-950'
            : 'border-zinc-300 dark:border-zinc-600',
        )"
      >
        <svg
          v-if="note.done"
          aria-hidden="true"
          class="size-2.5"
          fill="none"
          viewBox="0 0 10 10"
        >
          <path
            d="M2 5.2 4.1 7.2 8 3"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            :stroke-width="1.6"
          />
        </svg>
      </span>
      <span
        :class="cn(
          'truncate',
          note.done
            ? 'text-zinc-500 line-through dark:text-zinc-400'
            : 'text-zinc-800 dark:text-zinc-200',
        )"
      >
        {{ note.text }}
      </span>
    </li>
  </ul>
</template>
