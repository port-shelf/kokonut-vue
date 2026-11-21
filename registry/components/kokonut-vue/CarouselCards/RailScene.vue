<!--
  Drawn scenes of Momentum Rail: flat zinc layers, each parallaxing by its own depth.
  Ported from Kokonut UI's carousel-cards (https://kokonutui.com/docs/cards/carousel-cards, MIT).
-->
<script setup lang="ts">
import type { RailScene } from '.'
import { SCENES, TONE } from './scenes'

defineProps<{
  /** Which of the built-in scenes to draw. */
  scene: RailScene
}>()

const LAYER_CLASS = 'kokonutui-rail-layer absolute inset-y-0 -left-[15%] w-[130%]'
</script>

<template>
  <div aria-hidden="true" class="absolute inset-0 bg-zinc-200 dark:bg-zinc-700">
    <div
      v-for="layer in SCENES[scene]"
      :key="layer.depth"
      :class="LAYER_CLASS"
      :style="{ '--rail-depth': `${layer.depth}%` }"
    >
      <svg aria-hidden="true" class="h-full w-full" preserveAspectRatio="xMidYMax slice" viewBox="0 0 208 200">
        <component :is="shape.tag" v-for="(shape, i) in layer.shapes" :key="i" :class="TONE[shape.tone]" v-bind="shape.attrs" />
      </svg>
    </div>
  </div>
</template>
