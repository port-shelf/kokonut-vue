<!--
  Frame: one frame of the sheet, a button over the shot with its mark on top.
  Ported from the Frame helper in Kokonut UI's contact-sheet (https://kokonutui.com/docs/media/contact-sheet, MIT).
-->
<script setup lang="ts">
import type { ContactFrame, Mark } from './defaults'
import { AnimatePresence } from 'motion-v'
import { computed } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { frameStyle, nextMark } from './defaults'
import MarkStroke from './MarkStroke.vue'

const props = defineProps<{
  /** The frame to show. */
  frame: ContactFrame
  /** Its position in the sheet. */
  index: number
  /** The number printed for it. */
  number: number
  /** Its current mark. */
  mark: Mark | undefined
  /** Whether the loupe is on. */
  loupe: boolean
  /** Skip the draw and the fade. */
  reduceMotion: boolean
}>()

const emit = defineEmits<{
  /** Set this frame's mark. */
  mark: [index: number, mark: Mark | undefined]
  /** The pointer moved over the frame. */
  lens: [event: PointerEvent, frame: ContactFrame]
  /** The loupe should lift. */
  leave: []
}>()

const state = computed(() => {
  if (!props.mark)
    return ''
  return props.mark === 'pick' ? ', picked' : ', struck'
})

function onKeyDown(event: KeyboardEvent): void {
  const keys: Record<string, Mark | undefined> = {
    p: props.mark === 'pick' ? undefined : 'pick',
    x: props.mark === 'reject' ? undefined : 'reject',
    Backspace: undefined,
  }
  if (event.key in keys) {
    event.preventDefault()
    emit('mark', props.index, keys[event.key])
  }
}

function onClick(): void {
  // Lift the loupe so you see the mark go down.
  emit('leave')
  emit('mark', props.index, nextMark(props.mark))
}
</script>

<template>
  <div class="relative">
    <button
      :aria-label="`Frame ${number}: ${frame.alt}${state}`"
      :class="cn(
        'relative block aspect-[3/2] w-full overflow-hidden bg-zinc-800 outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950',
        loupe && 'cursor-none',
      )"
      type="button"
      @click="onClick"
      @keydown="onKeyDown"
      @pointerleave="emit('leave')"
      @pointermove="emit('lens', $event, frame)"
    >
      <span
        :class="cn(
          'absolute inset-0 bg-no-repeat transition-opacity duration-200',
          mark === 'reject' && 'opacity-35',
        )"
        :style="frameStyle(frame)"
      />
    </button>
    <AnimatePresence :initial="false">
      <MarkStroke
        v-if="mark"
        :key="mark"
        :index="index"
        :mark="mark"
        :reduce-motion="reduceMotion"
      />
    </AnimatePresence>
  </div>
</template>
