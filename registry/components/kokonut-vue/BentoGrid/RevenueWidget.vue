<!-- Demo widget from Kokonut UI's bento-grid (https://kokonutui.com/docs/cards/bento-grid, MIT): revenue figure, sparkline and breakdown. -->
<script setup lang="ts">
import type { WidgetSize } from '.'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { ACCENT_TEXT, MUTED, VALUE } from './styles'

defineProps<{
  /** Layout to show, picked from the cell's column span. */
  size: WidgetSize
}>()

const REVENUE_SERIES = [
  31,
  34,
  33,
  36,
  35,
  39,
  38,
  41,
  40,
  43,
  42,
  45,
  44,
  48,
] as const
const SPARK_POINTS = REVENUE_SERIES.map((v, i) => {
  const x = Math.round((i / (REVENUE_SERIES.length - 1)) * 1000) / 10
  const y = Math.round((1 - (v - 30) / 19) * 300) / 10 + 1
  return `${x},${y}`
}).join(' ')

const REVENUE_ROWS = [
  ['New', '$6,140'],
  ['Expansion', '$2,380'],
  ['Churned', '−$1,190'],
] as const
</script>

<template>
  <div v-if="size === 's'" class="flex h-full flex-col justify-end">
    <div>
      <p :class="cn(VALUE, 'text-2xl')">
        $48,210
      </p>
      <p class="mt-1 text-xs">
        <span :class="ACCENT_TEXT">+12.4%</span>
        <span :class="MUTED">{{ ' vs last month' }}</span>
      </p>
    </div>
  </div>
  <div v-else-if="size === 'm'" class="flex h-full flex-col justify-between gap-2">
    <div>
      <p :class="cn(VALUE, 'text-3xl')">
        $48,210
      </p>
      <p class="mt-1 text-xs">
        <span :class="ACCENT_TEXT">+12.4%</span>
        <span :class="MUTED">{{ ' vs last month' }}</span>
      </p>
    </div>
    <svg
      aria-hidden="true"
      class="h-10 w-full overflow-visible"
      preserveAspectRatio="none"
      viewBox="0 0 100 32"
    >
      <polyline
        fill="none"
        :points="SPARK_POINTS"
        stroke="var(--wg-accent)"
        stroke-linecap="round"
        stroke-linejoin="round"
        :stroke-width="1.75"
        vector-effect="non-scaling-stroke"
      />
    </svg>
  </div>
  <div v-else class="grid h-full grid-cols-[1.4fr_1fr] gap-6">
    <div class="flex min-w-0 flex-col justify-between gap-2">
      <div>
        <p :class="cn(VALUE, 'text-3xl')">
          $48,210
        </p>
        <p class="mt-1 text-xs">
          <span :class="ACCENT_TEXT">+12.4%</span>
          <span :class="MUTED">{{ ' vs last month' }}</span>
        </p>
      </div>
      <svg
        aria-hidden="true"
        class="h-10 w-full overflow-visible"
        preserveAspectRatio="none"
        viewBox="0 0 100 32"
      >
        <polyline
          fill="none"
          :points="SPARK_POINTS"
          stroke="var(--wg-accent)"
          stroke-linecap="round"
          stroke-linejoin="round"
          :stroke-width="1.75"
          vector-effect="non-scaling-stroke"
        />
      </svg>
    </div>
    <dl class="flex flex-col justify-end gap-1.5 text-xs">
      <div
        v-for="[label, value] in REVENUE_ROWS"
        :key="label"
        class="flex items-baseline justify-between border-zinc-100 border-b pb-1.5 last:border-0 last:pb-0 dark:border-zinc-800"
      >
        <dt :class="MUTED">
          {{ label }}
        </dt>
        <dd class="font-medium text-zinc-800 tabular-nums dark:text-zinc-200">
          {{ value }}
        </dd>
      </div>
    </dl>
  </div>
</template>
