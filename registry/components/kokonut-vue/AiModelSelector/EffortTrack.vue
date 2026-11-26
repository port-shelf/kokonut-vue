<script setup lang="ts">
import type { EffortLevel } from '.'
import { ref, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'

/**
 * A detent track: drag the thumb, click a stop or use the arrow keys. The
 * thumb snaps from stop to stop while dragging, so every position is valid.
 */
const props = defineProps<{
  /** The effort levels of the current model, lowest first. */
  levels: EffortLevel[]
  /** Index of the current level. */
  value: number
  /** Id of the element that labels the slider. */
  labelId: string
}>()

const emit = defineEmits<{
  /** Called with the index of the level the user moved to. */
  change: [index: number]
}>()

const track = useTemplateRef<HTMLDivElement>('track')
const dragging = ref(false)

function indexAt(clientX: number): number {
  const rect = track.value?.getBoundingClientRect()
  if (!rect) {
    return props.value
  }
  const share = (clientX - rect.left) / rect.width
  const count = props.levels.length
  return Math.min(count - 1, Math.max(0, Math.floor(share * count)))
}

function onKeyDown(event: KeyboardEvent): void {
  const count = props.levels.length
  const moves: Record<string, number> = {
    ArrowLeft: props.value - 1,
    ArrowDown: props.value - 1,
    ArrowRight: props.value + 1,
    ArrowUp: props.value + 1,
    Home: 0,
    End: count - 1,
  }
  if (event.key in moves) {
    event.preventDefault()
    emit('change', Math.min(count - 1, Math.max(0, moves[event.key])))
  }
}

function onPointerDown(event: PointerEvent): void {
  if (event.button !== 0) {
    return
  }
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  dragging.value = true
  emit('change', indexAt(event.clientX))
}

function onPointerMove(event: PointerEvent): void {
  if (dragging.value) {
    const next = indexAt(event.clientX)
    if (next !== props.value) {
      emit('change', next)
    }
  }
}
</script>

<template>
  <div
    :aria-labelledby="labelId"
    :aria-valuemax="levels.length - 1"
    :aria-valuemin="0"
    :aria-valuenow="value"
    :aria-valuetext="levels[value]?.label"
    class="h-8 cursor-pointer touch-none select-none rounded-full bg-zinc-100 p-0.5 outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:bg-white/5"
    role="slider"
    tabindex="0"
    @keydown="onKeyDown"
    @lostpointercapture="dragging = false"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="dragging = false"
  >
    <div ref="track" class="relative flex h-full">
      <!-- The thumb glides between stops, and resizes when a model has more or fewer levels. -->
      <span
        aria-hidden="true"
        :class="cn(
          'absolute inset-y-0 left-0 rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.08)] ring-1 ring-black/5 transition-[translate,width] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none dark:bg-zinc-700 dark:ring-white/10',
          dragging && 'duration-150',
        )"
        :style="{
          // Moved with translate, which skips layout, rather than left.
          translate: `${value * 100}% 0`,
          width: `${100 / levels.length}%`,
        }"
      />
      <span
        v-for="(level, index) in levels"
        :key="level.id"
        aria-hidden="true"
        :class="cn(
          'relative flex flex-1 items-center justify-center text-xs transition-colors duration-150',
          index === value
            ? 'font-medium text-zinc-900 dark:text-white'
            : 'text-zinc-600 dark:text-zinc-400',
        )"
      >
        {{ level.label }}
      </span>
    </div>
  </div>
</template>
