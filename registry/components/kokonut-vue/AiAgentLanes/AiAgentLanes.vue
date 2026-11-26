<!--
  AI Agent Lanes: a lead agent hands work to sub-agents that run side by side. Each gets a lane of tool calls, and you can scrub through the whole run.
  Ported from Kokonut UI's ai-agent-lanes (https://kokonutui.com/docs/ai/ai-agent-lanes, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { AgentLane } from '.'
import { AnimatePresence, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import Connectors from './Connectors.vue'
import { DEMO_ANSWER, DEMO_LANES, DEMO_TASK } from './defaults'
import LaneLabel from './LaneLabel.vue'
import PlayIcon from './PlayIcon.vue'
import Scrubber from './Scrubber.vue'
import StepBar from './StepBar.vue'
import StepTip from './StepTip.vue'
import Transcript from './Transcript.vue'
import { LANE_H, laneEnd, OPEN_MARGIN, placeLanes, playButtonLabel, statusLine } from './utils'

export interface AiAgentLanesProps {
  /** The question the lead agent is working on, shown as the title. */
  task?: string
  /** The first lane is the lead; the others are sub-agents it starts. */
  lanes?: AgentLane[]
  /**
   * The lead's final answer. Played back, it types out as the lead's last
   * step runs; live, it shows as you pass it, so stream it straight in.
   */
  answer?: string
  /**
   * Seconds since the run started, from your own clock. Pass it to draw a
   * run as it happens; leave it out and the lanes play back on their own.
   */
  elapsed?: number
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<AiAgentLanesProps>(), {
  task: DEMO_TASK,
  lanes: () => DEMO_LANES,
  answer: DEMO_ANSWER,
  elapsed: undefined,
})

const reduceMotion = useReducedMotion()
const live = computed(() => props.elapsed !== undefined)
const lanes = computed(() => placeLanes(props.lanes, props.elapsed))
const total = computed(() => Math.max(
  OPEN_MARGIN,
  props.elapsed ?? 0,
  ...lanes.value.flatMap(l => l.steps.map(s => s.end)),
))
const played = ref(0)
const now = computed(() => props.elapsed ?? played.value)
const playing = ref(false)
const selected = ref(lanes.value[0]?.id ?? '')
const hover = ref<{ lane: number, step: number } | null>(null)
const root = useTemplateRef<HTMLDivElement>('root')
// The run plays only while the card is on screen: it starts the first time
// it scrolls into view and holds its place while scrolled away.
const visible = ref(false)
const seen = ref(false)
// The effects start once mounted, like useEffect after the first render.
const mounted = ref(false)

let observer: IntersectionObserver | undefined
onMounted(() => {
  mounted.value = true
  const el = root.value
  if (!el) {
    return
  }
  observer = new IntersectionObserver(([entry]) => {
    visible.value = entry.isIntersecting
    if (entry.isIntersecting) {
      seen.value = true
    }
  })
  observer.observe(el)
})
onBeforeUnmount(() => observer?.disconnect())

// Start once it's first seen; reduced motion shows the finished run.
watch([live, reduceMotion, total, seen, mounted], (_value, _old, onCleanup) => {
  if (!mounted.value || live.value) {
    return
  }
  if (reduceMotion.value) {
    played.value = total.value
    return
  }
  if (!seen.value) {
    return
  }
  const id = setTimeout(() => {
    playing.value = true
  }, 500)
  onCleanup(() => clearTimeout(id))
}, { flush: 'post', immediate: true })

watch([playing, visible, total, live, mounted], (_value, _old, onCleanup) => {
  if (!mounted.value || !(playing.value && visible.value) || live.value) {
    return
  }
  const end = total.value
  let frame = 0
  let last = performance.now()
  const tick = (t: number): void => {
    const next = Math.min(end, played.value + (t - last) / 1000)
    last = t
    played.value = next
    if (next >= end) {
      playing.value = false
      return
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  onCleanup(() => cancelAnimationFrame(frame))
}, { flush: 'post', immediate: true })

const lead = computed(() => lanes.value[0])
const subs = computed(() => lanes.value.slice(1))
const done = computed(() => now.value >= total.value && lanes.value.every(l => now.value >= laneEnd(l)))
const running = computed(() => subs.value.filter(
  l => now.value >= (l.steps[0]?.start ?? 0) && now.value < laneEnd(l),
).length)
const x = (t: number): string => `${(t / total.value) * 100}%`
const hoverStep = computed(() => hover.value ? lanes.value[hover.value.lane]?.steps[hover.value.step] : undefined)
const shownLane = computed(() => lanes.value.find(l => l.id === selected.value) ?? lead.value)

function toggle(): void {
  if (done.value) {
    played.value = 0
    playing.value = true
    return
  }
  playing.value = !playing.value
}

function scrub(t: number): void {
  playing.value = false
  played.value = t
}

function setHover(lane: number, step: number, on: boolean): void {
  hover.value = on ? { lane, step } : null
}
</script>

<template>
  <div
    ref="root"
    :class="cn(
      'w-full max-w-2xl rounded-2xl bg-white ring-1 ring-black/[0.08] dark:bg-zinc-900 dark:ring-white/10',
      props.class,
    )"
  >
    <header class="flex items-start justify-between gap-4 border-black/[0.06] border-b px-4 py-3 dark:border-white/[0.08]">
      <div class="min-w-0">
        <p class="text-[11px] text-zinc-500 dark:text-zinc-400">
          {{ statusLine(done, running, now, total) }}
        </p>
        <h2 class="mt-0.5 font-medium text-sm text-zinc-900 leading-snug dark:text-zinc-100">
          {{ task }}
        </h2>
      </div>
      <button
        v-if="!live"
        :aria-label="playButtonLabel(done, playing)"
        class="flex size-8 shrink-0 items-center justify-center rounded-full text-zinc-600 ring-1 ring-black/10 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:text-zinc-300 dark:ring-white/15 dark:focus-visible:ring-zinc-400 dark:hover:bg-white/[0.07] dark:hover:text-white"
        type="button"
        @click="toggle"
      >
        <PlayIcon :done="done" :playing="playing" />
      </button>
    </header>

    <div class="px-4 pt-4">
      <div class="flex">
        <ul class="w-[84px] shrink-0 sm:w-28">
          <li v-for="(lane, i) in lanes" :key="lane.id" :style="{ height: `${LANE_H}px` }">
            <LaneLabel
              :active="selected === lane.id"
              :finished="i > 0 && now >= laneEnd(lane)"
              :lead="i === 0"
              :name="lane.name"
              :started="now >= (lane.steps[0]?.start ?? 0)"
              @select="selected = lane.id"
            />
          </li>
        </ul>

        <div class="relative min-w-0 flex-1">
          <Connectors :lead="lead" :now="now" :subs="subs" :total="total" />
          <div
            v-for="(lane, li) in lanes"
            :key="lane.id"
            class="relative border-black/[0.05] border-b border-dashed last:border-b-0 dark:border-white/[0.06]"
            :style="{ height: `${LANE_H}px` }"
          >
            <StepBar
              v-for="(step, si) in lane.steps"
              :key="`${step.label}-${step.start}`"
              :left="x(step.start)"
              :now="now"
              :step="step"
              :width="x(step.end - step.start)"
              @hover-change="on => setHover(li, si, on)"
              @select="selected = lane.id"
            />
          </div>
          <!--
            Moved with translate, not left, so the playhead skips layout
            on every frame. The full-width layer makes its % the track's,
            and the clip keeps it from widening the page.
          -->
          <div
            aria-hidden="true"
            class="pointer-events-none absolute inset-y-0 -right-px left-0 overflow-hidden"
          >
            <div class="h-full" :style="{ translate: `${x(now)} 0` }">
              <div class="h-full w-px bg-zinc-900/70 dark:bg-white/70" />
            </div>
          </div>
          <AnimatePresence>
            <!-- A bar scrubbed out of existence never fires pointerleave. -->
            <StepTip
              v-if="hoverStep && hover && now > hoverStep.start"
              :key="`${hover.lane}-${hover.step}`"
              :now="now"
              :step="hoverStep"
              :top="hover.lane * LANE_H"
              :total="total"
            />
          </AnimatePresence>
        </div>
      </div>

      <div :class="cn('flex items-center', live && 'hidden')">
        <span class="w-[84px] shrink-0 sm:w-28" />
        <Scrubber :now="now" :total="total" @scrub="scrub" />
      </div>
    </div>

    <Transcript
      :answer="answer"
      :lane="shownLane"
      :lead="selected === lead.id"
      :live="live"
      :now="now"
    />
  </div>
</template>
