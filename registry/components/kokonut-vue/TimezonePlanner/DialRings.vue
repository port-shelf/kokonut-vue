<!--
  DialRings: one ring per person, each drawn dim and again lit through the meeting wedge.
  Ported from the Rings and Ring helpers in Kokonut UI's timezone-planner (https://kokonutui.com/docs/inputs/timezone-planner, MIT).
-->
<script setup lang="ts">
import type { Day, PlannerPerson, Segment } from './planner'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DAY, KIND_BASE, KIND_LIT, mod, polar, ringBounds, slice } from './planner'

defineProps<{
  /** The planned day, with each person's shift. */
  day: Day
  /** The cut ring of each person. */
  segments: Segment[][]
  /** Everyone on the dial. */
  people: PlannerPerson[]
  /** The ring being pointed at, if any: the others fade. */
  focus: number | null
  /** Id of the clip path that holds the meeting wedge. */
  clipId: string
}>()

function midnightLine(index: number, count: number, shift: number): { x0: number, y0: number, x1: number, y1: number } {
  const { outer, inner } = ringBounds(index, count)
  // Where their clock passes midnight, so the day change shows on the ring.
  const midnight = mod(-shift, DAY)
  const [x0, y0] = polar(inner, midnight)
  const [x1, y1] = polar(outer, midnight)
  return { x0, y0, x1, y1 }
}
</script>

<template>
  <g class="opacity-100 transition-opacity duration-300 ease-out starting:opacity-0">
    <g
      v-for="(ring, i) in segments"
      :key="people[i]?.id ?? i"
      :class="cn(
        'transition-opacity duration-150 ease-out',
        focus !== null && focus !== i && 'opacity-35',
      )"
    >
      <!-- the dim ring -->
      <path
        v-for="segment in ring"
        :key="segment.from"
        :class="KIND_BASE[segment.kind]"
        :d="slice(ringBounds(i, people.length).inner, ringBounds(i, people.length).outer, segment.from, segment.to)"
      />
      <line
        v-if="day.shifts[i] !== 0"
        class="stroke-zinc-500 dark:stroke-zinc-400"
        :stroke-width="1.25"
        :x1="midnightLine(i, people.length, day.shifts[i]!).x0"
        :x2="midnightLine(i, people.length, day.shifts[i]!).x1"
        :y1="midnightLine(i, people.length, day.shifts[i]!).y0"
        :y2="midnightLine(i, people.length, day.shifts[i]!).y1"
      />
      <!-- the lit ring, seen only through the wedge -->
      <g :clip-path="`url(#${clipId})`">
        <path
          v-for="segment in ring"
          :key="segment.from"
          :class="KIND_LIT[segment.kind]"
          :d="slice(ringBounds(i, people.length).inner, ringBounds(i, people.length).outer, segment.from, segment.to)"
        />
      </g>
    </g>
  </g>
</template>
