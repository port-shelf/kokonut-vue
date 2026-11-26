<!--
  DayLanes: both calendars for the day, so you can see why the slot is free.
  Ported from the DayLanes helper in Kokonut UI's ai-schedule (https://kokonutui.com/docs/ai/ai-schedule, MIT).
-->
<script setup lang="ts">
import type { ScheduleSlot } from '.'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { EASE_OUT, pct, width } from './utils'

const props = defineProps<{
  /** The slot whose day is drawn. */
  entry: ScheduleSlot
  /** The guest's first name, as the label of their lane. */
  guest: string
}>()

const lanes = computed(() => [
  { label: 'You', spans: props.entry.you },
  { label: props.guest, spans: props.entry.them },
])
</script>

<template>
  <span class="mt-2.5 ml-[52px] flex flex-col gap-1.5 pb-0.5">
    <span class="relative flex flex-col gap-1">
      <span
        v-for="lane in lanes"
        :key="lane.label"
        class="flex h-3 items-center gap-2"
      >
        <span class="w-10 shrink-0 truncate text-[10.5px] text-zinc-600 dark:text-zinc-400">
          {{ lane.label }}
        </span>
        <span class="relative h-1.5 flex-1 rounded-full bg-zinc-100 dark:bg-white/[0.06]">
          <span
            v-for="[a, b] in lane.spans"
            :key="a"
            class="absolute inset-y-0 rounded-full bg-zinc-300 dark:bg-zinc-600"
            :style="{ left: pct(a), width: width(a, b) }"
          />
        </span>
      </span>
      <span class="pointer-events-none absolute inset-y-0 right-0 left-12">
        <motion.span
          :animate="{ opacity: 1, scaleY: 1 }"
          class="absolute -inset-y-0.5 min-w-1 rounded-[3px] bg-blue-500"
          :initial="{ opacity: 0, scaleY: 0.4 }"
          :style="{ left: pct(entry.at[0]), width: width(entry.at[0], entry.at[1]) }"
          :transition="{ duration: 0.3, ease: EASE_OUT, delay: 0.15 }"
        />
      </span>
    </span>
    <span class="relative ml-12 h-3 text-[10px] text-zinc-600 tabular-nums leading-3 dark:text-zinc-400">
      <span
        v-for="h in [9, 12, 15]"
        :key="h"
        class="absolute top-0 -translate-x-1/2"
        :style="{ left: pct(h) }"
      >
        {{ `${h}:00` }}
      </span>
    </span>
  </span>
</template>
