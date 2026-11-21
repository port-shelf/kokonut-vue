<!--
  SVG refraction filter used by the glass layers. Internal part of Liquid Glass Card.
  Ported from Kokonut UI's liquid-glass-card (https://kokonutui.com/docs/cards/liquid-glass-card, MIT).
-->
<script setup lang="ts">
import { DEFAULT_GLASS_FILTER_SCALE } from './glass'

withDefaults(defineProps<{
  /** Id of the filter, referenced by `backdrop-filter: url(#id)`. */
  id: string
  /** Strength of the displacement. */
  scale?: number
}>(), {
  scale: DEFAULT_GLASS_FILTER_SCALE,
})
</script>

<template>
  <svg aria-hidden="true" class="hidden" focusable="false">
    <defs>
      <filter
        :id="id"
        color-interpolation-filters="sRGB"
        height="200%"
        width="200%"
        x="-50%"
        y="-50%"
      >
        <feTurbulence
          baseFrequency="0.05 0.05"
          numOctaves="1"
          result="turbulence"
          seed="1"
          type="fractalNoise"
        />
        <feGaussianBlur
          in="turbulence"
          result="blurredNoise"
          stdDeviation="2"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="blurredNoise"
          result="displaced"
          :scale="scale"
          xChannelSelector="R"
          yChannelSelector="B"
        />
        <feGaussianBlur in="displaced" stdDeviation="4" />
      </filter>
    </defs>
  </svg>
</template>
