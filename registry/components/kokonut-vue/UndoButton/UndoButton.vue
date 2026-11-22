<!--
  Undo Button: an action button that gives you a few seconds to take it back, with the time left drawn around its own edge.
  Ported from Kokonut UI's undo-button (https://kokonutui.com/docs/buttons/undo-button, MIT).
-->
<script setup lang="ts">
import type { Component, ComponentPublicInstance, HTMLAttributes } from 'vue'
import { Archive, Check, Undo2 } from '@lucide/vue'
import { AnimatePresence, motion, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import UndoCountdown from './UndoCountdown.vue'

export interface UndoButtonProps {
  /** What the button does, e.g. "Archive". */
  label?: string
  /** The same action in the past tense, e.g. "Archived". */
  doneLabel?: string
  /** Icon component shown before the label while idle. */
  icon?: Component
  /** How long the action can be undone, in ms. */
  duration?: number
  /**
   * After the action commits, go back to the start after this many ms.
   * Pass `null` to stay on the done state.
   */
  resetAfter?: number | null
  /** Extra classes merged onto the button. */
  class?: HTMLAttributes['class']
}

type Phase = 'idle' | 'pending' | 'done'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<UndoButtonProps>(), {
  label: 'Archive',
  doneLabel: 'Archived',
  icon: () => Archive,
  duration: 5000,
  resetAfter: 2400,
})

const emit = defineEmits<{
  /** Called when the button is pressed and the undo window opens. */
  action: []
  /** Called when the window closes without an undo: do the real work here. */
  commit: []
  /** Called when the action is taken back. */
  undo: []
}>()

const EASE_OUT = [0.23, 1, 0.32, 1] as const
const STROKE = 1.5
const APPLE_PLATFORM = /Mac|iPhone|iPad/

// A pill outline that starts at the top centre and runs clockwise, so the
// countdown drains back toward where it began.
function pillPath(width: number, height: number): string {
  const s = STROKE / 2
  const r = height / 2 - s
  const left = s + r
  const right = width - s - r
  return [
    `M ${width / 2} ${s}`,
    `H ${right}`,
    `A ${r} ${r} 0 0 1 ${right} ${height - s}`,
    `H ${left}`,
    `A ${r} ${r} 0 0 1 ${left} ${s}`,
    'Z',
  ].join(' ')
}

function isEditable(target: EventTarget | null): boolean {
  return target instanceof HTMLElement
    && (target.isContentEditable
      || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
}

const phase = ref<Phase>('idle')
const seconds = ref(Math.ceil(props.duration / 1000))
const width = ref<number>()
const isMac = ref(true)
const reduceMotion = useReducedMotion()

const buttonRef = useTemplateRef<ComponentPublicInstance>('button')
const contentRef = useTemplateRef<HTMLSpanElement>('content')
const pathRef = useTemplateRef<ComponentPublicInstance>('path')
let hovered = false
let elapsed = 0
let remaining = 1
let stopMeasuring: (() => void) | undefined
let stopTracking: (() => void) | undefined

function buttonEl(): HTMLElement | null {
  return (buttonRef.value?.$el as HTMLElement | undefined) ?? null
}

function pathEl(): SVGPathElement | null {
  return (pathRef.value?.$el as SVGPathElement | undefined) ?? null
}

// Dashes in real lengths rather than pathLength, which Chrome scales
// inconsistently once the path changes size.
function paint(): void {
  const path = pathEl()
  if (!path)
    return
  const length = path.getTotalLength()
  path.style.strokeDasharray = `${length * remaining} ${length}`
}

onMounted(() => {
  isMac.value = APPLE_PLATFORM.test(navigator.platform)

  // The button's width follows its label, so the pill grows into
  // "Archived | Undo 5" instead of jumping.
  const content = contentRef.value
  if (content) {
    // +2 for the 1px border on each side.
    const observer = new ResizeObserver(() => {
      width.value = content.offsetWidth + 2
    })
    observer.observe(content)
    stopMeasuring = () => observer.disconnect()
  }

  // Keep the outline glued to the button while its width animates.
  const button = buttonEl()
  if (button) {
    const observer = new ResizeObserver(() => {
      pathEl()?.setAttribute('d', pillPath(button.offsetWidth, button.offsetHeight))
      paint()
    })
    observer.observe(button)
    stopTracking = () => observer.disconnect()
  }
})

onBeforeUnmount(() => {
  stopMeasuring?.()
  stopTracking?.()
})

function undo(): void {
  phase.value = 'idle'
  emit('undo')
}

watch([phase, () => props.duration], ([current], _prev, onCleanup) => {
  if (current !== 'pending')
    return
  const duration = props.duration
  elapsed = 0
  remaining = 1
  paint()
  seconds.value = Math.ceil(duration / 1000)

  let frame = 0
  let last = performance.now()
  const tick = (now: number): void => {
    // Hovering the button, or leaving the tab, holds the clock: nobody
    // should lose their chance to undo while reading it.
    if (!(hovered || document.hidden))
      elapsed += now - last
    last = now
    const left = Math.max(0, duration - elapsed)
    remaining = left / duration
    paint()
    seconds.value = Math.ceil(left / 1000)
    if (left === 0) {
      phase.value = 'done'
      emit('commit')
      return
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)

  const onKeyDown = (event: KeyboardEvent): void => {
    const mod = event.metaKey || event.ctrlKey
    if (mod && !event.shiftKey && event.key.toLowerCase() === 'z' && !isEditable(event.target)) {
      event.preventDefault()
      undo()
    }
  }
  window.addEventListener('keydown', onKeyDown)

  onCleanup(() => {
    cancelAnimationFrame(frame)
    window.removeEventListener('keydown', onKeyDown)
  })
}, { flush: 'post' })

watch([phase, () => props.resetAfter], ([current, resetAfter], _prev, onCleanup) => {
  if (current !== 'done' || resetAfter === null)
    return
  const timer = window.setTimeout(() => {
    phase.value = 'idle'
  }, resetAfter)
  onCleanup(() => window.clearTimeout(timer))
})

function handleClick(): void {
  if (phase.value === 'idle') {
    phase.value = 'pending'
    emit('action')
  }
  else if (phase.value === 'pending') {
    undo()
  }
}

function setHovered(event: PointerEvent, value: boolean): void {
  if (event.pointerType === 'mouse')
    hovered = value
}

const swap = computed(() => reduceMotion.value
  ? { duration: 0 }
  : { duration: 0.22, ease: EASE_OUT })

const ariaLabel = computed(() => ({
  idle: props.label,
  pending: `${props.doneLabel}. Undo, ${seconds.value} second${seconds.value === 1 ? '' : 's'} left`,
  done: props.doneLabel,
})[phase.value])
</script>

<template>
  <span class="relative inline-flex">
    <motion.button
      ref="button"
      v-bind="$attrs"
      :animate="{ width: width ?? 'auto' }"
      :aria-disabled="phase === 'done'"
      :aria-label="ariaLabel"
      :class="cn(
        'relative inline-flex h-10 select-none items-center justify-center overflow-hidden whitespace-nowrap rounded-full border font-medium text-sm outline-none',
        'transition-[background-color,border-color,color] duration-150 ease-out',
        'focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-2 dark:focus-visible:ring-zinc-400 dark:focus-visible:ring-offset-zinc-950',
        phase === 'done'
          ? 'cursor-default border-zinc-200 bg-zinc-50 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
          : 'border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50 active:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:active:bg-zinc-800 dark:hover:bg-zinc-900',
        props.class,
      )"
      :initial="false"
      :transition="swap"
      type="button"
      @click="handleClick"
      @pointerenter="setHovered($event, true)"
      @pointerleave="setHovered($event, false)"
    >
      <span ref="content" class="inline-flex px-4">
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.span
            :key="phase"
            :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
            class="inline-flex items-center gap-2"
            :exit="{ opacity: 0, y: -8, filter: 'blur(2px)' }"
            :initial="{ opacity: 0, y: 8, filter: 'blur(2px)' }"
            :transition="swap"
          >
            <template v-if="phase === 'idle'">
              <component :is="icon" aria-hidden="true" class="size-4" />
              {{ label }}
            </template>
            <template v-else-if="phase === 'pending'">
              <span class="text-zinc-500 dark:text-zinc-400">{{ doneLabel }}</span>
              <span aria-hidden="true" class="h-4 w-px bg-zinc-200 dark:bg-zinc-800" />
              <Undo2 aria-hidden="true" class="size-4" />
              Undo
              <UndoCountdown :reduce-motion="!!reduceMotion" :value="seconds" />
              <kbd class="hidden rounded border border-zinc-200 px-1 font-sans text-[11px] text-zinc-500 sm:inline dark:border-zinc-800 dark:text-zinc-400">
                {{ isMac ? '⌘Z' : 'Ctrl Z' }}
              </kbd>
            </template>
            <template v-else>
              <Check aria-hidden="true" class="size-4" />
              {{ doneLabel }}
            </template>
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.button>
    <svg
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <title>Time left to undo</title>
      <motion.path
        ref="path"
        tabindex="-1"
        :animate="{ opacity: phase === 'pending' ? 1 : 0 }"
        class="stroke-zinc-900 dark:stroke-zinc-100"
        fill="none"
        :initial="false"
        stroke-linecap="round"
        :stroke-width="STROKE"
        :transition="{ duration: phase === 'pending' ? 0.15 : 0.2 }"
      />
    </svg>
    <span aria-live="polite" class="sr-only">
      <template v-if="phase === 'pending'">{{ doneLabel }}. Press the button or {{ isMac ? 'Command' : 'Control' }} Z to undo.</template>
      <template v-if="phase === 'done'">{{ doneLabel }}</template>
    </span>
  </span>
</template>
