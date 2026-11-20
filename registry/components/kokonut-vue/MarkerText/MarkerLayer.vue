<!--
  MarkerLayer: one SVG layer of MarkerText (behind or over the text) that draws its strokes.
  Ported from Kokonut UI's marker-text (https://kokonutui.com/docs/texts/marker-text, MIT).
-->
<script setup lang="ts">
import type { Stroke } from './marker-text'
import { computed } from 'vue'
import { MASK_SPAN, PEN_EASE } from './marker-text'

const props = defineProps<{
  /** Every stroke of the text; this layer draws the ones that match `under`. */
  strokes: Stroke[]
  /** Behind the text (highlights) or over it. */
  under: boolean
  /** Turns the transitions on. */
  armed: boolean
  /** Honour prefers-reduced-motion: no drawing transition. */
  reduced: boolean
  /** Prefix that keeps mask ids unique per MarkerText. */
  maskId: string
}>()

const mine = computed(() => props.strokes.filter(s => s.under === props.under))

function transition(s: Stroke): string {
  return props.armed && !props.reduced
    ? `stroke-dashoffset ${s.duration}ms ${PEN_EASE} ${s.delay}ms`
    : 'none'
}
</script>

<template>
  <svg
    aria-hidden="true"
    class="pointer-events-none absolute top-0 left-0 overflow-visible" :class="[
      under ? '-z-10' : 'z-10',
    ]"
    height="1"
    width="1"
  >
    <g v-for="s in mine" :key="s.key">
      <mask
        :id="`${maskId}-${s.key}`"
        :height="MASK_SPAN"
        :width="MASK_SPAN"
        :x="-MASK_SPAN / 2"
        :y="-MASK_SPAN / 2"
        maskUnits="userSpaceOnUse"
      >
        <path
          :d="s.pen"
          fill="none"
          stroke="white"
          :stroke-dasharray="s.length + 1"
          :stroke-dashoffset="armed ? 0 : s.length + 1"
          :stroke-linecap="under ? 'butt' : 'round'"
          stroke-linejoin="round"
          :stroke-width="s.penWidth"
          :style="{ transition: transition(s) }"
        />
      </mask>
      <path
        :d="s.shape"
        :fill="s.color"
        :fill-opacity="s.alpha"
        :mask="`url(#${maskId}-${s.key})`"
      />
    </g>
  </svg>
</template>
