<script setup lang="ts">
import type { PlacedLane } from './utils'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Legend from './Legend.vue'
import { laneEnd, TOOL_NAME, writtenAnswer } from './utils'

const props = defineProps<{
  /** The lane whose steps are listed. */
  lane: PlacedLane
  /** The lane is the lead, so its last step types out the answer. */
  lead: boolean
  /** Seconds into the run. */
  now: number
  /** The lead's final answer. */
  answer: string
  /** The run is drawn live, so the answer shows as it comes. */
  live: boolean
}>()

const steps = computed(() => props.lane.steps.filter(s => props.now >= s.start))
const writing = computed(() => props.lead ? props.lane.steps.at(-1) : undefined)
const written = computed(() => writtenAnswer(props.answer, writing.value, props.now, props.live))
</script>

<template>
  <div class="min-h-[148px] border-black/[0.06] border-t px-4 py-3 dark:border-white/[0.08]">
    <div class="mb-2 flex items-center justify-between gap-3">
      <p class="text-[11px] text-zinc-500 dark:text-zinc-400">
        {{ lane.name }}<span v-if="lane.summary && now >= laneEnd(lane)" class="text-zinc-900 dark:text-zinc-100">{{ ` · ${lane.summary}` }}</span>
      </p>
      <Legend />
    </div>
    <p v-if="written" class="text-[13px] text-zinc-800 leading-relaxed dark:text-zinc-200">
      {{ written }}<span v-if="now < (writing?.end ?? 0)" class="ml-0.5 inline-block h-3 w-1.5 translate-y-[2px] rounded-[2px] bg-zinc-800 dark:bg-zinc-200" />
    </p>
    <ol v-else class="space-y-1.5">
      <li v-if="steps.length === 0" class="text-[12px] text-zinc-500 dark:text-zinc-400">
        Not started yet
      </li>
      <li
        v-for="step in steps"
        :key="`${step.label}-${step.start}`"
        class="flex items-baseline gap-2 text-[12px]"
      >
        <span
          :class="cn(
            'mt-px size-1.5 shrink-0 translate-y-[-1px] rounded-full',
            now >= step.end
              ? 'bg-zinc-300 dark:bg-zinc-600'
              : 'animate-pulse bg-teal-600 motion-reduce:animate-none dark:bg-teal-400',
          )"
        />
        <span class="w-14 shrink-0 text-zinc-500 dark:text-zinc-400">
          {{ TOOL_NAME[step.tool] }}
        </span>
        <span class="min-w-0 text-zinc-700 dark:text-zinc-300">
          {{ step.label }}<span v-if="now >= step.end && step.result" class="text-zinc-500 dark:text-zinc-400">{{ ` → ${step.result}` }}</span>
        </span>
      </li>
    </ol>
  </div>
</template>
