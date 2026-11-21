<!-- Demo widget from Kokonut UI's bento-grid (https://kokonutui.com/docs/cards/bento-grid, MIT): recent activity timeline. -->
<script setup lang="ts">
import type { WidgetSize } from '.'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { MUTED } from './styles'

const props = defineProps<{
  /** Layout to show, picked from the cell's column span. */
  size: WidgetSize
}>()

const EVENTS = [
  { time: '09:41', text: 'Release 4.2 promoted to production' },
  { time: '09:12', text: 'Invoice 2041 paid' },
  { time: '08:55', text: 'New teammate joined Design' },
  { time: 'Mon', text: 'Nightly backup verified' },
] as const

const EVENT_COUNT: Record<WidgetSize, number> = { s: 1, m: 3, l: 4 }

const count = computed(() => EVENT_COUNT[props.size])
const shown = computed(() => EVENTS.slice(0, count.value))
</script>

<template>
  <ol class="flex h-full flex-col justify-end">
    <li v-for="(event, i) in shown" :key="event.text" class="relative flex gap-3 pb-2 last:pb-0">
      <span class="relative flex w-2 shrink-0 justify-center pt-1.5">
        <span
          :class="cn(
            'size-2 rounded-full',
            i === 0
              ? 'bg-(--wg-accent)'
              : 'border border-zinc-300 bg-white dark:border-zinc-600 dark:bg-zinc-900',
          )"
        />
        <span v-if="i < count - 1" class="absolute top-4 bottom-[-6px] w-px bg-zinc-200 dark:bg-zinc-800" />
      </span>
      <span class="min-w-0 flex-1 text-xs leading-5">
        <span class="block truncate text-zinc-800 dark:text-zinc-200">
          {{ event.text }}
        </span>
        <span v-if="size === 's'" :class="MUTED">{{ `Today, ${event.time}` }}</span>
      </span>
      <span
        v-if="size !== 's'"
        :class="cn(MUTED, 'shrink-0 text-xs tabular-nums leading-5')"
      >
        {{ event.time }}
      </span>
    </li>
  </ol>
</template>
