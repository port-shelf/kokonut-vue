<!--
  ToastItem: one toast in the stack, with its status ring, lines, actions and the draining edge.
  Ported from the ToastItem helper in Kokonut UI's promise-toast (https://kokonutui.com/docs/feedback/promise-toast, MIT).
-->
<script setup lang="ts">
import type { PanInfo } from 'motion-v'
import type { ToastState } from './usePromiseToast'
import { X } from '@lucide/vue'
import { animate, AnimatePresence, motion, useMotionValue, useTransform } from 'motion-v'
import { computed, nextTick, ref, watch } from 'vue'
import ActionButton from './ActionButton.vue'
import CountedText from './CountedText.vue'
import StatusIcon from './StatusIcon.vue'

const props = defineProps<{
  /** The toast to draw. */
  toast: ToastState
  /** Its place in the stack, 0 being the front. */
  index: number
  /** Whether the stack is fanned out. */
  expanded: boolean
  /** Whether the drain timer is held. */
  paused: boolean
}>()

const emit = defineEmits<{
  /** Called when the toast should go away. */
  dismiss: []
  /** Called when Retry is pressed. */
  retry: []
  /** Called when Undo is pressed. */
  undo: []
}>()

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]
const STACK = { type: 'spring', stiffness: 380, damping: 34 } as const
const TOAST_H = 64
const GAP = 8
const VISIBLE = 3
const STAY_MS = 5000
const ENTER = { y: TOAST_H, opacity: 0, scale: 1 }
const DRAG_CONSTRAINTS = { left: 0, right: 0 }
const DRAG_ELASTIC = { left: 0.05, right: 0.9 }
const ROW_FADE = { duration: 0.2 }

const swiped = ref(false)
const life = useMotionValue(1)
const work = useMotionValue(0)
const x = useMotionValue(0)
// The further it's swiped, the more it fades.
const fade = useTransform(x, [0, 160], [1, 0])
const cardStyle = { height: `${TOAST_H}px`, opacity: fade }

const count = computed(() => props.toast.options.count)
const canUndo = computed(() => Boolean(props.toast.options.undo) && !props.toast.undone)
const settled = computed(() => props.toast.status === 'success')
const loading = computed(() => props.toast.status === 'loading')
const counted = computed(() => loading.value && count.value !== undefined && props.toast.done !== undefined)
const progress = computed(() => count.value && props.toast.done !== undefined
  ? props.toast.done / count.value.total
  : 0)

// Counted work fills the bar along the bottom edge as the task reports.
watch([counted, progress], ([isCounted, to], _previous, onCleanup) => {
  if (!isCounted) {
    work.set(0)
    return
  }
  const controls = animate(work, to, {
    duration: 0.3,
    ease: 'easeOut',
  })
  onCleanup(() => controls.stop())
}, { flush: 'post', immediate: true })

// A settled toast drains, then leaves. Hovering or hiding the tab pauses it.
watch([settled, () => props.paused], ([isSettled, isPaused], _previous, onCleanup) => {
  if (!isSettled) {
    life.set(1)
    return
  }
  const controls = animate(life, 0, {
    duration: (life.get() * STAY_MS) / 1000,
    ease: 'linear',
    onComplete: () => emit('dismiss'),
  })
  if (isPaused)
    controls.pause()
  onCleanup(() => controls.stop())
}, { flush: 'post', immediate: true })

const front = computed(() => props.index === 0)
const hidden = computed(() => props.index >= VISIBLE)
const y = computed(() => props.expanded ? -props.index * (TOAST_H + GAP) : -props.index * 12)
const scale = computed(() => props.expanded ? 1 : 1 - props.index * 0.05)

// motion-v rewrites an element's transform from its own state whenever the
// component re-renders, so everything handed to it stays the same object
// until a value in it really changes (a fresh literal per render is not).
const pose = computed(() => ({ y: y.value, scale: scale.value, opacity: hidden.value ? 0 : 1 }))
const rowPose = computed(() => ({ opacity: front.value || props.expanded ? 1 : 0 }))
const liStyle = computed(() => ({
  x,
  zIndex: 100 - props.index,
  pointerEvents: hidden.value ? 'none' as const : 'auto' as const,
}))

type Axis = number | string | undefined

function px(value: Axis): string {
  return typeof value === 'number' ? `${value}px` : (value ?? '0px')
}

// A draggable element is a layout-projection node in motion-v, and every time
// the stack re-renders (a toast changes status) the projection resets the
// element's transform to "none" and nothing writes the pose back, so the
// fanned-out toasts collapse onto the front one. Motion asks this template for
// the transform to reset to (with an empty `generated`); hand back the pose.
function keepTransform(values: { x?: Axis, y?: Axis, scale?: Axis }, generated: string): string {
  if (generated)
    return generated
  const { x, y, scale = 1 } = values
  const rest = [x, y].every(v => !v || v === '0px' || v === '0%') && Number(scale) === 1
  return rest ? 'none' : `translateX(${px(x)}) translateY(${px(y)}) scale(${scale})`
}

const exit = computed(() => swiped.value
  ? { x: '110%', opacity: 0, transition: { duration: 0.2 } }
  : {
      y: y.value + 10,
      opacity: 0,
      scale: scale.value * 0.97,
      transition: { duration: 0.15, ease: EASE_OUT },
    })

async function onDragEnd(_: unknown, info: PanInfo): Promise<void> {
  // A quick flick is enough; a slow drag has to go most of the way.
  if (info.offset.x > 100 || info.velocity.x > 400) {
    swiped.value = true
    // The leaving toast keeps the exit it last rendered with, so let that
    // render happen before the toast is removed (React batches both).
    await nextTick()
    emit('dismiss')
  }
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape')
    emit('dismiss')
}
</script>

<template>
  <motion.li
    :animate="pose"
    class="absolute inset-x-0 bottom-0 origin-top touch-pan-y"
    drag="x"
    :drag-constraints="DRAG_CONSTRAINTS"
    :drag-elastic="DRAG_ELASTIC"
    :exit="exit"
    :initial="ENTER"
    :style="liStyle"
    :transform-template="keepTransform"
    :transition="STACK"
    @drag-end="onDragEnd"
    @keydown="onKeyDown"
  >
    <motion.div
      class="group relative flex items-center gap-3 overflow-hidden rounded-2xl border border-zinc-200 bg-white px-3 shadow-[0_6px_20px_rgba(0,0,0,0.08)] dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-[0_6px_20px_rgba(0,0,0,0.4)]"
      :style="cardStyle"
    >
      <!-- Toasts behind the front one stay quiet until the stack fans out. -->
      <motion.div
        :animate="rowPose"
        class="flex min-w-0 flex-1 items-center gap-3"
        :initial="false"
        :transition="ROW_FADE"
      >
        <StatusIcon :status="toast.status" />
        <div class="relative min-w-0 flex-1">
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.div
              :key="toast.title"
              :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
              :exit="{ opacity: 0, y: -6, filter: 'blur(2px)' }"
              :initial="{ opacity: 0, y: 6, filter: 'blur(2px)' }"
              :transition="{ duration: 0.22, ease: EASE_OUT }"
            >
              <p class="truncate font-medium text-[14px]">
                {{ toast.title }}
              </p>
              <p class="truncate text-[12.5px] text-zinc-500 tabular-nums dark:text-zinc-400">
                <CountedText v-if="counted && count" :count="count" :work="work" /><template v-else>
                  {{ toast.body }}
                </template>
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        <AnimatePresence :initial="false" mode="popLayout">
          <ActionButton v-if="toast.status === 'error'" key="retry" @click="emit('retry')">
            Retry
          </ActionButton>
          <ActionButton v-if="settled && canUndo" key="undo" @click="emit('undo')">
            <svg
              aria-hidden="true"
              class="-ml-0.5 size-4 -rotate-90"
              viewBox="0 0 16 16"
            >
              <circle
                class="fill-none stroke-zinc-300 dark:stroke-zinc-600"
                cx="8"
                cy="8"
                r="6"
                stroke-width="2"
              />
              <motion.circle
                class="fill-none stroke-zinc-900 dark:stroke-zinc-100"
                cx="8"
                tabindex="-1"
                cy="8"
                r="6"
                stroke-linecap="round"
                stroke-width="2"
                :style="{ pathLength: life }"
              />
            </svg>
            Undo
          </ActionButton>
        </AnimatePresence>
        <button
          aria-label="Dismiss"
          class="flex size-7 shrink-0 items-center justify-center rounded-full text-zinc-500 outline-hidden transition-[opacity,color] duration-150 hover:text-zinc-700 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:text-zinc-400 dark:hover:text-zinc-200 dark:focus-visible:ring-zinc-400 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
          type="button"
          @click="emit('dismiss')"
        >
          <X aria-hidden="true" class="size-3.5" />
        </button>
      </motion.div>

      <!-- Counted work fills a hairline along the bottom edge. -->
      <AnimatePresence>
        <motion.span
          v-if="counted"
          aria-hidden="true"
          class="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-zinc-900 dark:bg-zinc-100"
          :exit="{ opacity: 0, transition: { duration: 0.3 } }"
          :style="{ scaleX: work }"
        />
      </AnimatePresence>
    </motion.div>
  </motion.li>
</template>
