<!--
  Internal to SwooshText: one letter as a stack of extrusion layers plus the face.
  Ported from Kokonut UI's swoosh-text (https://kokonutui.com/docs/texts/swoosh-text, MIT).
-->
<script setup lang="ts">
import { computed } from 'vue'
import { layerColor, layerTransform, REST_LIGHT } from './swoosh-text'

const props = defineProps<{
  /** The character to draw. */
  char: string
  /** Number of stacked layers behind the face. */
  depth: number
  /** Distance between layers, in em. */
  step: number
  /** Optional color for the deepest layer only. */
  accent?: string
}>()

// Deepest layer first so the face paints on top.
const layers = computed(() => Array.from({ length: props.depth }, (_, i) => props.depth - i))
</script>

<template>
  <span class="relative inline-block" data-key="">
    <span
      v-for="i in layers"
      :key="i"
      class="absolute inset-0"
      :style="{
        color: layerColor(i, depth, accent),
        transform: layerTransform(i, depth, step, REST_LIGHT, 0),
      }"
    >{{ char }}</span>
    <span
      class="relative inline-block text-[var(--ex-face)]"
      :style="{ transform: layerTransform(0, depth, step, REST_LIGHT, 0) }"
    >{{ char }}</span>
  </span>
</template>
