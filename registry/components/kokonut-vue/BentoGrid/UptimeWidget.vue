<!-- Demo widget from Kokonut UI's bento-grid (https://kokonutui.com/docs/cards/bento-grid, MIT): uptime percentage with a day strip. -->
<script setup lang="ts">
import type { WidgetSize } from '.'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { MUTED, VALUE } from './styles'

const props = defineProps<{
  /** Layout to show, picked from the cell's column span. */
  size: WidgetSize
}>()

const UPTIME_INCIDENT_AGO = 18
const TICK_KEYS = Array.from({ length: 45 }, (_, i) => `t${i}`)

const ticks = computed(() => props.size === 'l' ? 45 : 30)
const keys = computed(() => TICK_KEYS.slice(0, ticks.value))
</script>

<template>
  <div class="flex h-full flex-col justify-end gap-3">
    <div class="flex items-baseline gap-2">
      <p :class="cn(VALUE, 'text-2xl')">
        99.98%
      </p>
      <p v-if="size !== 's'" :class="cn(MUTED, 'text-xs')">
        last {{ ticks }} days
      </p>
    </div>
    <p v-if="size === 's'" :class="cn(MUTED, 'text-xs')">
      All systems normal
    </p>
    <div v-else class="flex h-7 gap-[3px]">
      <span
        v-for="(key, i) in keys"
        :key="key"
        :class="cn(
          'flex-1 rounded-[2px]',
          i === ticks - UPTIME_INCIDENT_AGO
            ? 'bg-(--wg-accent)'
            : 'bg-zinc-200 dark:bg-zinc-800',
        )"
      />
    </div>
    <p v-if="size === 'l'" :class="cn(MUTED, 'text-xs')">
      One incident {{ UPTIME_INCIDENT_AGO }} days ago: slower API responses for
      4 minutes.
    </p>
  </div>
</template>
