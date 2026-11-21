<!-- Demo widget from Kokonut UI's bento-grid (https://kokonutui.com/docs/cards/bento-grid, MIT): active users count and daily bars. -->
<script setup lang="ts">
import type { WidgetSize } from '.'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { ACCENT_TEXT, MUTED, VALUE } from './styles'

const props = defineProps<{
  /** Layout to show, picked from the cell's column span. */
  size: WidgetSize
}>()

const USERS_SERIES = [
  1820,
  1960,
  2010,
  1890,
  2240,
  1450,
  1380,
  2120,
  2380,
  2290,
  2510,
  2640,
  1720,
  2841,
] as const
const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const
const BAR_KEYS = USERS_SERIES.map((_, i) => `d${i}`)

const values = computed<readonly number[]>(() => props.size === 'm' ? USERS_SERIES.slice(-7) : USERS_SERIES)
const labels = computed<readonly string[]>(() => props.size === 'm' ? DAY_LABELS : [...DAY_LABELS, ...DAY_LABELS])
const keys = computed(() => BAR_KEYS.slice(-values.value.length))
const max = computed(() => Math.max(...values.value))
</script>

<template>
  <div v-if="size === 's'" class="flex h-full flex-col justify-end gap-1">
    <p :class="cn(VALUE, 'text-2xl')">
      2,841
    </p>
    <p class="text-xs">
      <span :class="ACCENT_TEXT">+6.2%</span>
      <span :class="MUTED">{{ ' today' }}</span>
    </p>
  </div>
  <div v-else class="flex h-full flex-col gap-3">
    <div class="flex items-baseline gap-2">
      <p :class="cn(VALUE, 'text-2xl')">
        2,841
      </p>
      <p class="text-xs">
        <span :class="ACCENT_TEXT">+6.2%</span>
        <span :class="MUTED">{{ ' active today' }}</span>
      </p>
    </div>
    <div class="min-h-0 flex-1">
      <div class="flex h-full min-h-0 flex-col gap-1">
        <div class="flex min-h-0 flex-1 items-end gap-1">
          <div
            v-for="(v, i) in values"
            :key="keys[i]"
            :class="cn(
              'flex-1 rounded-[3px]',
              i === values.length - 1
                ? 'bg-(--wg-accent)'
                : 'bg-zinc-200 dark:bg-zinc-800',
            )"
            :style="{ height: `${Math.round((v / max) * 100)}%` }"
          />
        </div>
        <div class="flex gap-1">
          <span
            v-for="(label, i) in labels"
            :key="keys[i]"
            :class="cn(MUTED, 'flex-1 text-center text-[10px] leading-3')"
          >
            {{ label }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
