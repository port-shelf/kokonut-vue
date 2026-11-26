<!--
  Mic, stop, play and pause stay mounted and crossfade with a little blur,
  so every swap reads as one control changing state.
  Part of AI Voice, ported from Kokonut UI's ai-voice (https://kokonutui.com/docs/ai/ai-voice, MIT).
-->
<script setup lang="ts">
import type { Face } from './utils'
import { Mic, Pause, Play } from '@lucide/vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** Which of the four faces is showing. */
  visible: Record<Face, boolean>
}>()

const FACE_CLASS
  = 'absolute transition-[opacity,filter,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity'
const ICON = 'h-6 w-6 text-black/90 dark:text-white/90'
function faceState(visible: boolean): string {
  return visible ? 'scale-100 opacity-100 blur-0' : 'scale-50 opacity-0 blur-[3px]'
}
</script>

<template>
  <Mic
    aria-hidden="true"
    :class="cn(FACE_CLASS, ICON, faceState(visible.mic))"
  />
  <span
    aria-hidden="true"
    :class="cn(
      FACE_CLASS,
      'h-5 w-5 rounded-[6px] bg-red-500 dark:bg-red-400',
      faceState(visible.stop),
    )"
  />
  <Play
    aria-hidden="true"
    :class="cn(FACE_CLASS, ICON, 'fill-current', faceState(visible.play))"
  />
  <Pause
    aria-hidden="true"
    :class="cn(FACE_CLASS, ICON, 'fill-current', faceState(visible.pause))"
  />
</template>
