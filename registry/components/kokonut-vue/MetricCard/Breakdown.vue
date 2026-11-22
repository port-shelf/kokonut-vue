<!-- Each segment's share of what the card reads. Pick one to chart it alone. Part of MetricCard, ported from Kokonut UI's metric-card (https://kokonutui.com/docs/cards/metric-card, MIT). -->
<script setup lang="ts">
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { sum, SWATCHES } from './metric'

const props = defineProps<{
  /** Names of the parts that add up to the metric. */
  segments: string[]
  /** One value per segment. */
  parts: number[]
  /** Index of the segment charted alone, or null for all. */
  focus: number | null
  label: string
  format: (value: number) => string
}>()

const emit = defineEmits<{
  /** Called with the index of the segment the user picked. */
  choose: [index: number]
}>()

const partsTotal = computed(() => sum(props.parts))
// The charted segment takes the ink, so its swatch matches the line.
function swatch(i: number): string {
  return SWATCHES[props.focus === i ? 0 : i % SWATCHES.length]
}
function share(i: number): number {
  return partsTotal.value ? (props.parts[i] / partsTotal.value) * 100 : 0
}
</script>

<template>
  <div class="mt-4 border-zinc-100 border-t pt-4 dark:border-zinc-900">
    <div aria-hidden="true" class="flex h-1.5 gap-0.5">
      <span
        v-for="(name, i) in segments"
        :key="name"
        :class="cn(
          'min-w-0 rounded-full transition-[flex-grow,opacity] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
          swatch(i),
          focus !== null && focus !== i && 'opacity-25',
        )"
        :style="{ flexGrow: parts[i] ?? 0 }"
      />
    </div>
    <ul class="-mx-2 mt-2.5">
      <li v-for="(name, i) in segments" :key="name">
        <button
          :aria-label="`${name} ${format(parts[i] ?? 0)} ${share(i).toFixed(0)}%. ${focus === i ? `Show all of ${label}` : `Show only ${name}`}`"
          :aria-pressed="focus === i"
          :class="cn(
            'flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm outline-none transition-[background-color,opacity] duration-150 ease-out hover:bg-zinc-50 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:hover:bg-zinc-900',
            focus === i && 'bg-zinc-100 hover:bg-zinc-100 dark:bg-zinc-900',
            focus !== null && focus !== i && 'opacity-50',
          )"
          type="button"
          @click="emit('choose', i)"
        >
          <span :class="cn('size-2 shrink-0 rounded-full', swatch(i))" />
          <span class="flex-1 truncate text-zinc-600 dark:text-zinc-300">{{ `${name} ` }}</span>
          <span class="font-medium tabular-nums">{{ `${format(parts[i] ?? 0)} ` }}</span>
          <span class="w-10 text-right text-zinc-600 tabular-nums dark:text-zinc-400">{{ share(i).toFixed(0) }}%</span>
        </button>
      </li>
    </ul>
  </div>
</template>
