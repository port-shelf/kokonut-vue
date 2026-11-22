<!-- The drag handle, followed by the divider that sets it apart. -->
<script setup lang="ts">
import type { Hint } from './dock'
import { GripHorizontal, GripVertical } from '@lucide/vue'
import { motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { FOCUS_RING } from './dock'

defineProps<{
  /** Whether the dock is vertical (docked left or right). */
  vertical: boolean
  /** Whether the dock is being dragged. */
  dragging: boolean
  /** Whether this button is the one in the tab order. */
  tabbable: boolean
  /** How the handle moves when the dock turns. */
  reflow: object
  /** Shows and hides the tooltip. */
  hint: Hint
}>()

const emit = defineEmits<{
  /** Called when the handle is pressed. */
  down: [e: PointerEvent]
  /** Called when the pointer moves over the handle. */
  move: [e: PointerEvent]
  /** Called when the pointer is released or capture is lost. */
  up: [e: PointerEvent]
  /** Called when Enter or Space moves the dock to the next edge. */
  nextEdge: []
}>()

function onFocus(e: FocusEvent, hint: Hint): void {
  const el = e.currentTarget as HTMLElement
  if (el.matches(':focus-visible'))
    hint.show(el, 'Drag, or Enter to move')
}

function onKeyDown(e: KeyboardEvent): void {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    emit('nextEdge')
  }
}
</script>

<template>
  <motion.div
    class="shrink-0"
    layout
    :layout-dependency="vertical"
    :transition="reflow"
  >
    <button
      aria-label="Move toolbar"
      :class="cn(
        'flex touch-none items-center justify-center rounded-md text-zinc-500 transition-colors duration-150 hover:text-zinc-700 dark:hover:text-zinc-200',
        vertical ? 'h-5 w-9' : 'h-9 w-5',
        dragging ? 'cursor-grabbing' : 'cursor-grab',
        FOCUS_RING,
      )"
      data-dock-item
      :tabindex="tabbable ? 0 : -1"
      type="button"
      @blur="hint.hide()"
      @focus="onFocus($event, hint)"
      @keydown="onKeyDown"
      @lostpointercapture="emit('up', $event)"
      @pointerdown="emit('down', $event)"
      @pointerenter="hint.show($event.currentTarget as HTMLElement, 'Drag to dock')"
      @pointerleave="hint.hide()"
      @pointermove="emit('move', $event)"
    >
      <component :is="vertical ? GripHorizontal : GripVertical" aria-hidden="true" class="size-4" :stroke-width="1.75" />
    </button>
  </motion.div>
  <motion.div
    aria-hidden="true"
    :class="cn(
      'shrink-0 bg-zinc-200 dark:bg-zinc-800',
      vertical ? 'my-0.5 h-px w-5' : 'mx-0.5 h-5 w-px',
    )"
    layout
    :layout-dependency="vertical"
    :transition="reflow"
  />
</template>
