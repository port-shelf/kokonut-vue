<!--
  The face itself: one SVG, 100×100 units, every number rounded. Part of the Avatar Picker port.
  Ported from Kokonut UI's avatar-picker (https://kokonutui.com/docs/inputs/avatar-picker, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Face } from './face'
import type { Look } from './motion'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { blobPath, hairFrontPath, INK, mouthPath, n, rgb } from './face'

const props = defineProps<{
  face: Face
  /** Pointer-follow offset for the eyes, in face units. */
  look?: Look
  /** Receives the group that blinks. */
  blinkRef?: (node: unknown) => void
  class?: HTMLAttributes['class']
}>()

const cx = 50
const cy = 50

const g = computed(() => {
  const s = props.face.shape
  const eyeY = cy + s.eyeY
  const glassR = Math.max(s.eyeRx, s.eyeRy) + 3.2
  const neckTop = cy + s.headH - 6
  const shoulderTop = cy + s.headH + 3
  const sw = 30 + s.shoulders * 8
  return {
    s,
    eyeY,
    glassR,
    neckTop,
    shoulderTop,
    hairBack: blobPath(
      cx,
      cy - s.headH * 0.15,
      s.headW + 1 + s.hairVolume * 2.5,
      s.headH * 0.85 + s.hairVolume * 4,
      s.headH * 0.15 + s.hairLength * (s.headH + 14),
      s.headSquare * 0.6,
    ),
    shirt: `M${n(cx - sw)} 100C${n(cx - sw)} ${n(shoulderTop + 6)} ${n(cx - sw * 0.55)} ${n(shoulderTop)} ${cx} ${n(shoulderTop)}C${n(cx + sw * 0.55)} ${n(shoulderTop)} ${n(cx + sw)} ${n(shoulderTop + 6)} ${n(cx + sw)} 100Z`,
    head: blobPath(cx, cy, s.headW, s.headH, s.headH, s.headSquare, s.chin),
    hairFront: hairFrontPath(s, cx, cy),
    browL: `M${n(cx - s.eyeGap - 3.2)} ${n(eyeY - s.browLift + s.browTilt)}L${n(cx - s.eyeGap + 3.2)} ${n(eyeY - s.browLift - s.browTilt)}`,
    browR: `M${n(cx + s.eyeGap - 3.2)} ${n(eyeY - s.browLift - s.browTilt)}L${n(cx + s.eyeGap + 3.2)} ${n(eyeY - s.browLift + s.browTilt)}`,
    nose: `M${n(cx - 1.5 - s.nose)} ${n(eyeY + 8 + s.nose * 1.5)}Q${cx} ${n(eyeY + 9.5 + s.nose * 1.5)} ${n(cx + 1.5 + s.nose)} ${n(eyeY + 8 + s.nose * 1.5)}`,
    mouth: mouthPath(s, cx, cy + s.headH * 0.5),
    bridge: `M${n(cx - s.eyeGap + glassR)} ${n(eyeY)}Q${cx} ${n(eyeY - 2)} ${n(cx + s.eyeGap - glassR)} ${n(eyeY)}`,
  }
})
</script>

<template>
  <svg
    aria-hidden="true"
    :class="cn('block h-full w-full', props.class)"
    viewBox="12 14 76 76"
  >
    <rect :fill="rgb(face.bg)" height="100" width="100" />
    <!-- Long hair sits behind the head. -->
    <path :d="g.hairBack" :fill="rgb(face.hair, 0.9)" />
    <path :d="g.shirt" :fill="rgb(face.shirt)" />
    <rect
      :fill="rgb(face.skin, 0.9)"
      :height="n(g.shoulderTop - g.neckTop + 3)"
      rx="3"
      width="12"
      :x="cx - 6"
      :y="n(g.neckTop)"
    />
    <ellipse
      :cx="n(cx - g.s.headW)"
      :cy="n(cy + 2)"
      :fill="rgb(face.skin, 0.95)"
      rx="3"
      ry="4.5"
    />
    <ellipse
      :cx="n(cx + g.s.headW)"
      :cy="n(cy + 2)"
      :fill="rgb(face.skin, 0.95)"
      rx="3"
      ry="4.5"
    />
    <path :d="g.head" :fill="rgb(face.skin)" />
    <path :d="g.hairFront" :fill="rgb(face.hair)" />
    <g :fill="INK" :opacity="n(0.045 * g.s.cheeks)">
      <circle :cx="n(cx - g.s.eyeGap - 3)" :cy="n(g.eyeY + 7)" r="3.4" />
      <circle :cx="n(cx + g.s.eyeGap + 3)" :cy="n(g.eyeY + 7)" r="3.4" />
    </g>
    <g
      :stroke="INK"
      stroke-linecap="round"
      stroke-opacity="0.85"
      :stroke-width="n(Math.max(0, g.s.browWeight))"
    >
      <path :d="g.browL" />
      <path :d="g.browR" />
    </g>
    <motion.g tabindex="-1" :style="look ? { x: look.x, y: look.y } : undefined">
      <g
        :ref="blinkRef"
        class="transition-transform duration-75 ease-out"
        :style="{ transformBox: 'fill-box', transformOrigin: 'center' }"
      >
        <ellipse
          :cx="n(cx - g.s.eyeGap)"
          :cy="n(g.eyeY)"
          :fill="INK"
          :rx="n(g.s.eyeRx)"
          :ry="n(g.s.eyeRy)"
        />
        <ellipse
          :cx="n(cx + g.s.eyeGap)"
          :cy="n(g.eyeY)"
          :fill="INK"
          :rx="n(g.s.eyeRx)"
          :ry="n(g.s.eyeRy)"
        />
      </g>
    </motion.g>
    <path
      :d="g.nose"
      fill="none"
      :stroke="INK"
      stroke-linecap="round"
      stroke-opacity="0.35"
      stroke-width="1.2"
    />
    <path
      :d="g.mouth"
      :fill="INK"
      :stroke="INK"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width="1.6"
    />
    <g
      fill="none"
      :opacity="n(Math.max(0, Math.min(1, g.s.glasses)))"
      :stroke="INK"
      stroke-width="1.2"
    >
      <circle :cx="n(cx - g.s.eyeGap)" :cy="n(g.eyeY)" :r="n(g.glassR)" />
      <circle :cx="n(cx + g.s.eyeGap)" :cy="n(g.eyeY)" :r="n(g.glassR)" />
      <path :d="g.bridge" />
    </g>
  </svg>
</template>
