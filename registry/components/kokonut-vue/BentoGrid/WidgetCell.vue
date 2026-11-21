<!-- One cell of the widget grid, ported from Kokonut UI's bento-grid (https://kokonutui.com/docs/cards/bento-grid, MIT). -->
<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { WidgetGridItem } from '.'
import { GripVertical } from '@lucide/vue'
import { AnimatePresence, motion } from 'motion-v'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { COLUMNS, NARROW_COLUMNS, narrowSpan, SIZE_LABEL, sizeForSpan } from './layout'
import { NodeOut } from './NodeOut'

const props = defineProps<{
  item: WidgetGridItem
  span: number
  narrow: boolean
  lifted: boolean
  dimmed: boolean
  instructionsId: string
  /** Registers the cell element with the grid. */
  cellRef: (el: Element | ComponentPublicInstance | null) => void
  /** Registers the grip button with the grid. */
  gripRef: (el: Element | ComponentPublicInstance | null) => void
}>()

const emit = defineEmits<{
  pressStart: [e: PointerEvent]
  gripPointerDown: [e: PointerEvent]
  gripKeyDown: [e: KeyboardEvent]
  gripBlur: []
  resizePointerDown: [e: PointerEvent]
  resizeKeyDown: [e: KeyboardEvent]
  pointed: [on: boolean]
  focusChange: [on: boolean]
}>()

function size(): ReturnType<typeof sizeForSpan> {
  return sizeForSpan(props.span, props.narrow)
}

function handleFocus(e: FocusEvent): void {
  if ((e.target as HTMLElement).matches(':focus-visible')) {
    emit('focusChange', true)
  }
}

function handleBlur(e: FocusEvent): void {
  if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) {
    emit('focusChange', false)
  }
}

// Long-pressing with a finger would otherwise open the system menu.
function handleContextMenu(e: MouseEvent): void {
  if (props.lifted || (e as PointerEvent).pointerType === 'touch') {
    e.preventDefault()
  }
}
</script>

<template>
  <!-- eslint-disable vue-a11y/no-static-element-interactions, vue-a11y/no-noninteractive-element-interactions -- long press is a pointer shortcut; the grip button is the accessible control. -->
  <div
    :ref="cellRef"
    :class="cn(
      'group/cell relative @xl/wg:col-span-(--span) col-span-(--span-n) select-none [-webkit-touch-callout:none]',
      'transition-opacity duration-200 ease-out',
      dimmed && 'opacity-45',
      lifted && 'z-20',
    )"
    :data-lifted="lifted || undefined"
    :style="{ '--span': span, '--span-n': narrowSpan(span) }"
    @contextmenu="handleContextMenu"
    @focusin="handleFocus"
    @focusout="handleBlur"
    @pointerdown="emit('pressStart', $event)"
    @pointerenter="$event.pointerType === 'mouse' && emit('pointed', true)"
    @pointerleave="$event.pointerType === 'mouse' && emit('pointed', false)"
  >
    <!-- Surface: scaled by the engine while a resize settles. -->
    <div class="pointer-events-none absolute inset-0 origin-top-left rounded-2xl border border-zinc-200 bg-white transition-colors duration-200 group-data-lifted/cell:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:group-data-lifted/cell:border-zinc-700">
      <!-- Lift shadow, faded in by the engine. -->
      <div class="absolute inset-0 rounded-2xl opacity-0 shadow-[0_24px_48px_-16px_rgb(0_0_0/0.22),0_8px_16px_-8px_rgb(0_0_0/0.12)] dark:shadow-[0_24px_48px_-12px_rgb(0_0_0/0.7),0_8px_16px_-8px_rgb(0_0_0/0.5)]" />
    </div>

    <div class="relative flex h-full flex-col p-4 pt-3">
      <div class="mb-2 flex h-7 shrink-0 items-center gap-2">
        <span aria-hidden="true" class="text-zinc-400 dark:text-zinc-500">
          <NodeOut :node="item.icon" />
        </span>
        <span class="truncate font-medium text-[13px] text-zinc-600 dark:text-zinc-400">
          {{ item.title }}
        </span>
        <button
          :ref="gripRef"
          :aria-describedby="instructionsId"
          :aria-label="`Move ${item.title} (${SIZE_LABEL[size()]})`"
          :aria-pressed="lifted"
          :class="cn(
            '-mr-2 ml-auto flex size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-zinc-400 outline-none',
            'transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200',
            'focus-visible:ring-(--wg-accent) focus-visible:ring-2',
            lifted
              && 'cursor-grabbing bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200',
          )"
          data-no-press
          type="button"
          @blur="emit('gripBlur')"
          @keydown="emit('gripKeyDown', $event)"
          @pointerdown="emit('gripPointerDown', $event)"
        >
          <GripVertical aria-hidden="true" class="size-4" />
        </button>
      </div>

      <div class="relative min-h-0 flex-1">
        <AnimatePresence :initial="false">
          <motion.div
            :key="size()"
            :animate="{ opacity: 1 }"
            class="absolute inset-0"
            :exit="{ opacity: 0 }"
            :initial="{ opacity: 0 }"
            :transition="{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }"
          >
            <NodeOut :node="item.render(size())" />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>

    <button
      :aria-label="`Resize ${item.title}, ${narrow ? narrowSpan(span) : span} of ${narrow ? NARROW_COLUMNS : COLUMNS} columns`"
      :class="cn(
        'absolute right-0 bottom-0 flex size-7 cursor-ew-resize touch-none items-end justify-end rounded-br-2xl p-1.5 text-zinc-400 outline-none dark:text-zinc-500',
        'opacity-0 transition-opacity duration-150 focus-visible:opacity-100 group-hover/cell:opacity-100 [@media(hover:none)]:opacity-70',
        'hover:text-zinc-700 focus-visible:text-(--wg-accent) dark:hover:text-zinc-200',
      )"
      data-no-press
      type="button"
      @keydown="emit('resizeKeyDown', $event)"
      @pointerdown="emit('resizePointerDown', $event)"
    >
      <svg
        aria-hidden="true"
        class="size-2.5"
        fill="none"
        viewBox="0 0 10 10"
      >
        <circle cx="8.5" cy="3.5" fill="currentColor" r="1.1" />
        <circle cx="6" cy="6" fill="currentColor" r="1.1" />
        <circle cx="3.5" cy="8.5" fill="currentColor" r="1.1" />
      </svg>
    </button>
  </div>
</template>
