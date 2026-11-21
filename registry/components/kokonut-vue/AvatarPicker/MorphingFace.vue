<!--
  Renders the face for `seed` and, when the seed changes, eases every feature from where it is now to the new values instead of crossfading.
  Ported from Kokonut UI's avatar-picker (https://kokonutui.com/docs/inputs/avatar-picker, MIT).
-->
<script setup lang="ts">
import type { AnimationPlaybackControls } from 'motion-v'
import type { Look } from './motion'
import { animate, useReducedMotion } from 'motion-v'
import { shallowRef, watch } from 'vue'
import { MORPH } from './defaults'
import { createFace, lerpFace } from './face'
import FaceArt from './FaceArt.vue'

const props = withDefaults(defineProps<{
  seed: string
  morph?: boolean
  look?: Look
  blinkRef?: (node: unknown) => void
}>(), {
  morph: true,
  look: undefined,
  blinkRef: undefined,
})

const face = shallowRef(createFace(props.seed))
let shown = face.value
// The seed whose face is fully on screen, or null mid-morph. Lets the
// effect skip a no-op morph on mount and after every spin lands, each of
// which would otherwise re-render the face every frame for nothing.
let settled: string | null = props.seed
const reduceMotion = useReducedMotion()

watch(
  [() => props.seed, () => props.morph, reduceMotion],
  ([seed, morph, reduced], _prev, onCleanup) => {
    if (settled === seed)
      return
    const target = createFace(seed)
    if (!morph || reduced) {
      shown = target
      settled = seed
      face.value = target
      return
    }
    const from = shown
    settled = null
    const controls: AnimationPlaybackControls = animate(0, 1, {
      ...MORPH,
      onUpdate: (t: number) => {
        const next = lerpFace(from, target, t)
        shown = next
        face.value = next
      },
      onComplete: () => {
        settled = seed
      },
    })
    onCleanup(() => controls.stop())
  },
  { flush: 'post' },
)
</script>

<template>
  <FaceArt :blink-ref="blinkRef" :face="face" :look="look" />
</template>
