<script setup lang="ts">
import type { PlacedLane } from './utils'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { clamp01, LANE_H, laneEnd } from './utils'

const props = defineProps<{
  /** The lead lane. */
  lead: PlacedLane
  /** The sub-agent lanes. */
  subs: PlacedLane[]
  /** Seconds into the run. */
  now: number
  /** Length of the whole run, in seconds. */
  total: number
}>()

// Lines from the lead out to each sub-agent, and back when they report.
const svg = useTemplateRef<SVGSVGElement>('svg')
const width = ref(0)
let observer: ResizeObserver | undefined

onMounted(() => {
  const el = svg.value
  if (!el) {
    return
  }
  // clientWidth on an <svg> reads 0 in some engines; the observed box does not.
  observer = new ResizeObserver(([entry]) => {
    width.value = entry.contentRect.width
  })
  observer.observe(el)
})
onBeforeUnmount(() => observer?.disconnect())

const fork = computed(() => props.lead.steps[0]?.end ?? 0)
const join = computed(() => props.lead.steps.at(-1)?.start ?? props.total)
const xAt = (t: number): number => (t / props.total) * width.value
const yAt = (lane: number): number => lane * LANE_H + LANE_H / 2
const reach = (from: number, to: number): number => clamp01((props.now - from) / (to - from))
const top = yAt(0)
const fx = computed(() => xAt(fork.value))
const jx = computed(() => xAt(join.value))
const waitEnd = computed(() => xAt(Math.min(Math.max(props.now, fork.value), join.value)))

const paths = computed(() => props.subs.map((lane, i) => {
  const y = yAt(i + 1)
  const sx = xAt(lane.steps[0]?.start ?? fork.value)
  const ex = xAt(laneEnd(lane))
  return {
    id: lane.id,
    out: `M ${fx.value} ${top} C ${fx.value + 6} ${top} ${fx.value + 2} ${y} ${sx} ${y}`,
    back: `M ${ex} ${y} C ${jx.value - 18} ${y} ${jx.value - 12} ${top} ${jx.value} ${top}`,
    outOffset: 1 - reach(fork.value, fork.value + 0.2),
    backOffset: 1 - reach(join.value - 0.35, join.value),
  }
}))
</script>

<template>
  <svg
    ref="svg"
    aria-hidden="true"
    class="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
  >
    <template v-if="width > 0">
      <!-- The lead waits on its sub-agents between handing off and writing. -->
      <line
        class="stroke-zinc-300 dark:stroke-zinc-600"
        stroke-dasharray="2 3"
        :x1="fx"
        :x2="waitEnd"
        :y1="top"
        :y2="top"
      />
      <g
        v-for="p in paths"
        :key="p.id"
        class="fill-none stroke-zinc-400 dark:stroke-zinc-500"
      >
        <path
          :d="p.out"
          pathLength="1"
          stroke-dasharray="1 1"
          :stroke-dashoffset="p.outOffset"
        />
        <path
          :d="p.back"
          pathLength="1"
          stroke-dasharray="1 1"
          :stroke-dashoffset="p.backOffset"
        />
      </g>
    </template>
  </svg>
</template>
