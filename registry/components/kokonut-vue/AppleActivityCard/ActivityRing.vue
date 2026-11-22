<!--
  One activity ring: the track, the animated lap, the overflow lap with its end cap and the goal pulse.
  Part of the Apple Activity Card, ported from Kokonut UI's apple-activity-card (https://kokonutui.com/docs/cards/apple-activity-card, MIT).
-->
<script setup lang="ts">
import type { ActivityData } from '.'
import type { RingNodes } from './ring'
import { animate, motion } from 'motion-v'
import { computed, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { drawSeconds, EASE_OUT, paintRing, ratioOf, STAGGER, STROKE } from './ring'

const props = defineProps<{
  data: ActivityData
  index: number
  inView: boolean
  reduceMotion: boolean
  dimmed: boolean
  /** Looks up the legend's count element for this ring. */
  countEl: () => HTMLSpanElement | null
}>()

const emit = defineEmits<{
  active: [active: boolean]
}>()

const radius = computed(() => (props.data.size - STROKE) / 2)
const circumference = computed(() => radius.value * 2 * Math.PI)
const center = computed(() => props.data.size / 2)
const ratio = computed(() => ratioOf(props.data))
const progressLabel = computed(() => `${props.data.label}: ${props.data.current} of ${props.data.target} ${props.data.unit}, ${Math.round(ratio.value * 100)}%`)

const gradientId = useId()
const shadowId = useId()
const base = useTemplateRef<SVGCircleElement>('base')
const lap = useTemplateRef<SVGCircleElement>('lap')
const cap = useTemplateRef<SVGGElement>('cap')
const pulse = useTemplateRef<SVGCircleElement>('pulse')

// Where the ring last stood, so new values carry on from there instead of
// redrawing from empty. Null until the first draw.
let shown: number | null = null

// Keyed on the values, not the object: a parent re-rendering with the same
// numbers in a fresh array must not restart the draw.
watch(
  [() => props.inView, () => props.reduceMotion, () => props.data.size, () => props.data.current, ratio, () => props.index],
  ([inView, reduceMotion, size, current, ratioValue, index], _old, onCleanup) => {
    if (!inView) {
      return
    }
    const ringNodes: RingNodes = {
      base: base.value,
      lap: lap.value,
      cap: cap.value,
      pulse: pulse.value,
      count: props.countEl(),
    }
    const ring = { size, current }
    if (reduceMotion || ratioValue === 0) {
      paintRing(ringNodes, ring, ratioValue, ratioValue)
      shown = ratioValue
      return
    }
    const from = shown
    // First draw: start from zero right away, so the number doesn't show its
    // final value while the ring waits for its turn.
    if (from === null) {
      paintRing(ringNodes, ring, 0, ratioValue)
    }
    let pulsed = (from ?? 0) >= 1
    const controls = animate(from ?? 0, ratioValue, {
      duration: drawSeconds(ratioValue),
      delay: from === null ? index * STAGGER : 0,
      ease: EASE_OUT,
      onUpdate: (p: number) => {
        shown = p
        paintRing(ringNodes, ring, p, ratioValue)
        // The goal is hit: the cap pulses once at the top of the ring.
        if (!pulsed && p >= 1) {
          pulsed = true
          ringNodes.pulse?.animate(
            [
              { transform: 'scale(1)', opacity: 0.6 },
              { transform: 'scale(2.4)', opacity: 0 },
            ],
            { duration: 560, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
          )
        }
      },
    })
    onCleanup(() => controls.stop())
  },
  { flush: 'post' },
)
</script>

<template>
  <motion.div
    :animate="inView ? { opacity: 1, transform: 'scale(1)' } : undefined"
    class="pointer-events-none absolute inset-0 flex items-center justify-center"
    :initial="{ opacity: 0, transform: 'scale(0.96)' }"
    :transition="{ duration: 0.3, delay: index * STAGGER, ease: EASE_OUT }"
  >
    <!-- The ring is focusable so keyboard users get the same focus dimming as hover; it has no action of its own. -->
    <!-- eslint-disable-next-line vue-a11y/no-noninteractive-tabindex -->
    <svg
      :aria-label="progressLabel"
      :class="cn(
        '-rotate-90 overflow-visible rounded-full outline-none transition-opacity duration-200 ease-out focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400',
        // Neon hues wash out on white, so light mode caps their lightness
        // (hue and chroma kept) and the gradient deepens instead of fading.
        '[--ring-from:oklch(from_var(--ring)_min(l,0.8)_c_h)] [--ring-to:oklch(from_var(--ring)_min(l,0.7)_c_h)]',
        'dark:[--ring-from:var(--ring)] dark:[--ring-to:var(--ring-end)]',
        dimmed && 'opacity-25',
      )"
      :height="data.size"
      role="img"
      :style="{ '--ring': data.color, '--ring-end': data.colorEnd }"
      tabindex="0"
      :viewBox="`0 0 ${data.size} ${data.size}`"
      :width="data.size"
      @blur="emit('active', false)"
      @focus="emit('active', true)"
    >
      <title>{{ progressLabel }}</title>
      <defs>
        <linearGradient :id="gradientId" x1="0%" x2="100%" y1="0%" y2="100%">
          <stop offset="0%" style="stop-color: var(--ring-from)" />
          <stop offset="100%" style="stop-color: var(--ring-to)" />
        </linearGradient>
        <!-- Lets the second lap read as lying on top of the first. -->
        <filter :id="shadowId" height="300%" width="300%" x="-100%" y="-100%">
          <feDropShadow
            dx="0"
            dy="-2.5"
            flood-color="#000"
            flood-opacity="0.5"
            stdDeviation="2"
          />
        </filter>
      </defs>

      <!-- The track is the ring's hover target, so each ring only reacts over its own band. -->
      <circle
        class="text-zinc-200/60 dark:text-zinc-800/60"
        :cx="center"
        :cy="center"
        fill="none"
        pointer-events="stroke"
        :r="radius"
        stroke="currentColor"
        :stroke-width="STROKE"
        @pointerenter="(event: PointerEvent) => { if (event.pointerType === 'mouse') emit('active', true) }"
        @pointerleave="emit('active', false)"
      />
      <circle
        ref="base"
        :cx="center"
        :cy="center"
        fill="none"
        pointer-events="none"
        :r="radius"
        :stroke="`url(#${gradientId})`"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="circumference"
        stroke-linecap="round"
        :stroke-width="STROKE"
      />
      <circle
        ref="lap"
        :cx="center"
        :cy="center"
        fill="none"
        pointer-events="none"
        :r="radius"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="circumference"
        stroke-linecap="round"
        :stroke-width="STROKE"
        style="opacity: 0; stroke: var(--ring-to)"
      />
      <!-- End cap of the overflow lap; its shadow shows it passing over the start of the ring. -->
      <g
        ref="cap"
        pointer-events="none"
        style="opacity: 0; transform-box: view-box; transform-origin: center"
      >
        <circle
          :cx="center + radius"
          :cy="center"
          :filter="`url(#${shadowId})`"
          :r="STROKE / 2"
          style="fill: var(--ring-to)"
        />
      </g>
      <!-- Goal pulse, at the top of the ring where the first lap closes. -->
      <circle
        ref="pulse"
        :cx="center + radius"
        :cy="center"
        fill="none"
        pointer-events="none"
        :r="STROKE / 2"
        :stroke-width="2"
        style="opacity: 0; stroke: var(--ring-to); transform-box: fill-box; transform-origin: center"
      />
    </svg>
  </motion.div>
</template>
