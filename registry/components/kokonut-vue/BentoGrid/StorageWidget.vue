<!-- Demo widget from Kokonut UI's bento-grid (https://kokonutui.com/docs/cards/bento-grid, MIT): storage usage bar and legend. -->
<script setup lang="ts">
import type { WidgetSize } from '.'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { MUTED, VALUE } from './styles'

const props = defineProps<{
  /** Layout to show, picked from the cell's column span. */
  size: WidgetSize
}>()

const STORAGE = [
  { label: 'Media', gb: 182, tone: 'bg-(--wg-accent)' },
  { label: 'Documents', gb: 96, tone: 'bg-zinc-500 dark:bg-zinc-400' },
  { label: 'Backups', gb: 64, tone: 'bg-zinc-300 dark:bg-zinc-600' },
] as const
const STORAGE_TOTAL = 500
const STORAGE_USED = STORAGE.reduce((sum, s) => sum + s.gb, 0)

const segments = computed<readonly { label: string, gb: number, tone: string }[]>(() =>
  props.size === 's'
    ? [{ label: 'Used', gb: STORAGE_USED, tone: 'bg-(--wg-accent)' }]
    : STORAGE,
)
</script>

<template>
  <div class="flex h-full flex-col justify-end gap-2.5">
    <p class="flex items-baseline gap-1.5">
      <span :class="cn(VALUE, 'text-2xl')">{{ STORAGE_USED }} GB</span>
      <span :class="cn(MUTED, 'text-xs')">of {{ STORAGE_TOTAL }}</span>
    </p>
    <div class="flex h-1.5 gap-px overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
      <span
        v-for="s in segments"
        :key="s.label"
        :class="cn('h-full', s.tone)"
        :style="{ width: `${(s.gb / STORAGE_TOTAL) * 100}%` }"
      />
    </div>
    <ul v-if="size !== 's'" class="flex flex-wrap gap-x-4 gap-y-1 text-xs">
      <li v-for="s in STORAGE" :key="s.label" class="flex items-center gap-1.5">
        <span :class="cn('size-2 rounded-full', s.tone)" />
        <span :class="MUTED">{{ s.label }}</span>
        <span v-if="size === 'l'" class="text-zinc-800 tabular-nums dark:text-zinc-200">
          {{ s.gb }} GB
        </span>
      </li>
    </ul>
  </div>
</template>
