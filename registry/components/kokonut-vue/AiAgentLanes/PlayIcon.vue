<script setup lang="ts">
import { Pause, Play, RotateCcw } from '@lucide/vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'

defineProps<{
  /** The run has finished, so the control replays it. */
  done: boolean
  /** The run is playing, so the control pauses it. */
  playing: boolean
}>()

const FACE
  = 'absolute inset-0 size-3.5 transition-[opacity,filter,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none'
function face(on: boolean): string {
  return on ? 'scale-100 opacity-100 blur-0' : 'scale-[0.3] opacity-0 blur-[3px]'
}
</script>

<!-- Play, pause and replay stay mounted and crossfade, so the swap reads as one control. -->
<template>
  <span aria-hidden="true" class="relative size-3.5">
    <Play :class="cn(FACE, face(!(done || playing)))" />
    <Pause :class="cn(FACE, face(!done && playing))" />
    <RotateCcw :class="cn(FACE, face(done))" />
  </span>
</template>
