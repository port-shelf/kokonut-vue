<script setup lang="ts">
import { computed } from 'vue'
import { formatTime, TICK } from './utils'

const props = defineProps<{
  /** Seconds into the run. */
  now: number
  /** Length of the whole run, in seconds. */
  total: number
}>()

const emit = defineEmits<{
  /** The run time was dragged to `t` seconds. */
  scrub: [t: number]
}>()

const ticks = computed(() => Array.from(
  { length: Math.floor(props.total / TICK) + 1 },
  (_, i) => i * TICK,
))
</script>

<template>
  <div class="relative min-w-0 flex-1 pt-1 pb-3">
    <div class="relative h-4 text-[10px] text-zinc-500 tabular-nums dark:text-zinc-400">
      <span
        v-for="t in ticks"
        :key="t"
        class="absolute -translate-x-1/2 font-mono first:translate-x-0"
        :style="{ left: `${(t / total) * 100}%` }"
      >{{ `${t}s` }}</span>
    </div>
    <input
      :aria-valuetext="formatTime(now)"
      aria-label="Run time"
      class="peer absolute inset-x-0 -top-1 h-6 w-full cursor-ew-resize opacity-0"
      :max="total"
      min="0"
      step="0.1"
      type="range"
      :value="now"
      @input="emit('scrub', Number(($event.target as HTMLInputElement).value))"
    >
    <!-- The range input is invisible, so its focus ring lives on the knob. -->
    <span
      aria-hidden="true"
      class="pointer-events-none absolute -top-[3px] h-[7px] w-[7px] -translate-x-1/2 rounded-full bg-zinc-900 peer-focus-visible:ring-2 peer-focus-visible:ring-zinc-500 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-white dark:bg-white dark:peer-focus-visible:ring-white/40 dark:peer-focus-visible:ring-offset-zinc-900"
      :style="{ left: `${(now / total) * 100}%` }"
    />
  </div>
</template>
