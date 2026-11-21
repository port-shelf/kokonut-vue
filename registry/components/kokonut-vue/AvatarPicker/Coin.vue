<!--
  The preview is a coin with real thickness: a stack of discs in 3D. It turns around its vertical axis and swaps faces as it passes edge-on, so a spin reads like a slot reel without any crossfade.
  Ported from Kokonut UI's avatar-picker (https://kokonutui.com/docs/inputs/avatar-picker, MIT).
-->
<script setup lang="ts">
import type { MotionValue } from 'motion-v'
import type { Look } from './motion'
import { motion, useTransform } from 'motion-v'
import { COIN, FLY } from './defaults'
import { round2 } from './face'
import MorphingFace from './MorphingFace.vue'

const props = defineProps<{
  layoutId: string
  seed: string
  angle: MotionValue<number>
  spinning: boolean
  label: string
  look: Look
  blinkRef: (node: unknown) => void
  coinRef: (node: unknown) => void
}>()

// Fold the running angle into -90..90 so the front always faces us.
const tilt = useTransform(props.angle, a => a - 180 * Math.round(a / 180))
const transform = useTransform(tilt, t => `rotateY(${round2(t)}deg)`)
const shade = useTransform(tilt, t => round2((Math.abs(t) / 90) * 0.35))
</script>

<template>
  <motion.div
    :ref="coinRef"
    class="relative z-10 cursor-grab touch-pan-y select-none rounded-full active:cursor-grabbing"
    :layout-id="layoutId"
    :style="{ width: COIN, height: COIN, perspective: 600 }"
    :transition="FLY"
  >
    <motion.div
      :aria-label="label"
      class="relative h-full w-full"
      role="img"
      :style="{ transform, transformStyle: 'preserve-3d' }"
    >
      <div
        v-for="z in [6, 5, 4, 3, 2, 1]"
        :key="z"
        aria-hidden="true"
        class="absolute inset-0 rounded-full bg-zinc-300 dark:bg-zinc-600"
        :style="{ transform: `translateZ(-${z}px)` }"
      />
      <div class="absolute inset-0 overflow-hidden rounded-full ring-1 ring-black/10 ring-inset">
        <MorphingFace
          :blink-ref="blinkRef"
          :look="look"
          :morph="!spinning"
          :seed="seed"
        />
        <motion.div
          aria-hidden="true"
          class="absolute inset-0 bg-black"
          :style="{ opacity: shade }"
        />
      </div>
    </motion.div>
  </motion.div>
</template>
