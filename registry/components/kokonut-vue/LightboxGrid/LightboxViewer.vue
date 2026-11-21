<!-- Internal: the open view of the lightbox, portaled to body. Ported from the Viewer in Kokonut UI's lightbox-grid (MIT). -->
<script setup lang="ts">
import type { MotionValue } from 'motion-v'
import type { ComponentPublicInstance } from 'vue'
import type { LightboxImage } from '.'
import type { Rect } from './geometry'
import { animate, motion, useTransform } from 'motion-v'
import { computed, onMounted, useTemplateRef } from 'vue'
import { AXIS_LOCK, DISMISS_DISTANCE, DISMISS_SPEED, EASE, SETTLE, SWIPE_SPEED } from './geometry'
import LightboxButton from './LightboxButton.vue'

const props = defineProps<{
  images: LightboxImage[]
  index: number
  rect: Rect
  x: MotionValue<number>
  y: MotionValue<number>
  scale: MotionValue<number>
  clip: MotionValue<string>
  alpha: MotionValue<number>
  fade: MotionValue<number>
  settled: boolean
}>()

const emit = defineEmits<{
  /** Called to close the viewer, with the release velocity (px/ms) of a flick. */
  close: [velocity?: { x: number, y: number }]
  /** Called to move to the next (1) or previous (-1) photo. */
  step: [direction: 1 | -1]
}>()

interface DragState {
  id: number
  startX: number
  startY: number
  axis: 'x' | 'y' | null
  samples: { x: number, y: number, t: number }[]
}

const closeButton = useTemplateRef<ComponentPublicInstance>('closeButton')
const dialog = useTemplateRef<HTMLDivElement>('dialog')
let drag: DragState | null = null
const backdrop = useTransform(props.fade, v => v * 0.92)
const image = computed(() => props.images[props.index] as LightboxImage)
const hasPrev = computed(() => props.index > 0)
const hasNext = computed(() => props.index < props.images.length - 1)

onMounted(() => {
  (closeButton.value?.$el as HTMLElement | undefined)?.focus({ preventScroll: true })
})

function handlePointerDown(event: PointerEvent): void {
  if (!props.settled || event.button !== 0)
    return
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  drag = {
    id: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    axis: null,
    samples: [{ x: event.clientX, y: event.clientY, t: event.timeStamp }],
  }
}

// Pulling away shrinks the photo and lets the page show through.
function followVertical(dx: number, dy: number): void {
  const pull = Math.min(Math.abs(dy) / window.innerHeight, 1)
  props.x.set(dx)
  props.y.set(dy)
  props.scale.set(1 - pull * 0.45)
  props.fade.set(1 - Math.min(Math.abs(dy) / 360, 1) * 0.85)
}

// Past the first or last photo the drag only gives a little.
function followHorizontal(dx: number): void {
  const blocked = (dx > 0 && !hasPrev.value) || (dx < 0 && !hasNext.value)
  props.x.set(blocked ? dx * 0.25 : dx)
}

function handlePointerMove(event: PointerEvent): void {
  const d = drag
  if (!d || d.id !== event.pointerId)
    return
  const dx = event.clientX - d.startX
  const dy = event.clientY - d.startY
  if (!d.axis) {
    if (Math.hypot(dx, dy) < AXIS_LOCK)
      return
    d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
  }
  d.samples.push({ x: event.clientX, y: event.clientY, t: event.timeStamp })
  if (d.samples.length > 5)
    d.samples.shift()
  if (d.axis === 'y')
    followVertical(dx, dy)
  else
    followHorizontal(dx)
}

function releaseVertical(dy: number, velocity: { x: number, y: number }): void {
  if (
    Math.abs(dy) > DISMISS_DISTANCE
    || Math.abs(velocity.y) > DISMISS_SPEED
  ) {
    emit('close', velocity)
    return
  }
  animate(props.x, 0, SETTLE)
  animate(props.y, 0, SETTLE)
  animate(props.scale, 1, SETTLE)
  animate(props.fade, 1, { duration: 0.2, ease: EASE })
}

function releaseHorizontal(dx: number, vx: number): void {
  const far = Math.abs(dx) > props.rect.width * 0.22 || Math.abs(vx) > SWIPE_SPEED
  if (far && dx < 0 && hasNext.value)
    emit('step', 1)
  else if (far && dx > 0 && hasPrev.value)
    emit('step', -1)
  else
    animate(props.x, 0, SETTLE)
}

function handlePointerUp(event: PointerEvent): void {
  const d = drag
  if (!d || d.id !== event.pointerId)
    return
  drag = null
  const first = d.samples[0] as DragState['samples'][number]
  const last = d.samples.at(-1) ?? first
  const dt = Math.max(1, last.t - first.t)
  const velocity = { x: (last.x - first.x) / dt, y: (last.y - first.y) / dt }
  if (d.axis === 'y')
    releaseVertical(event.clientY - d.startY, velocity)
  else if (d.axis === 'x')
    releaseHorizontal(event.clientX - d.startX, velocity.x)
}

function handleKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
  }
  else if (event.key === 'ArrowRight' && hasNext.value) {
    emit('step', 1)
  }
  else if (event.key === 'ArrowLeft' && hasPrev.value) {
    emit('step', -1)
  }
  else if (event.key === 'Tab') {
    // Keep focus inside the viewer.
    const focusable = Array.from(
      dialog.value?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [],
    )
    const first = focusable[0]
    const last = focusable.at(-1)
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    }
    else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }
}
</script>

<template>
  <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -- keys for the whole viewer: Escape, arrows and the focus trap -->
  <div
    ref="dialog"
    :aria-label="image.caption ?? image.alt"
    aria-modal="true"
    class="fixed inset-0 z-[100]"
    role="dialog"
    @keydown="handleKeyDown"
  >
    <motion.div
      aria-hidden="true"
      class="absolute inset-0 bg-zinc-950"
      :style="{ opacity: backdrop }"
      @click="emit('close')"
    />

    <motion.div
      class="absolute cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing"
      :style="{
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        x,
        y,
        scale,
        clipPath: clip,
        opacity: alpha,
        willChange: 'transform, clip-path',
      }"
      @lostpointercapture="handlePointerUp"
      @pointercancel="handlePointerUp"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
    >
      <img
        :alt="image.alt"
        class="pointer-events-none h-full w-full object-cover"
        draggable="false"
        :height="image.height"
        loading="lazy"
        :src="image.src"
        :width="image.width"
      >
    </motion.div>

    <motion.div
      class="pointer-events-none absolute inset-0"
      :style="{ opacity: fade }"
    >
      <div class="pointer-events-auto absolute top-3 right-3 flex items-center gap-3 sm:top-4 sm:right-4">
        <span class="text-sm text-white/60 tabular-nums">{{ `${index + 1} / ${images.length}` }}</span>
        <LightboxButton
          ref="closeButton"
          label="Close"
          @click="emit('close')"
        >
          <svg
            aria-hidden="true"
            class="size-4"
            fill="none"
            viewBox="0 0 16 16"
          >
            <path
              d="m4 4 8 8M12 4l-8 8"
              stroke="currentColor"
              stroke-linecap="round"
              stroke-width="1.6"
            />
          </svg>
        </LightboxButton>
      </div>
      <LightboxButton
        class="pointer-events-auto absolute top-1/2 left-4 hidden -translate-y-1/2 sm:flex"
        label="Previous photo"
        :unavailable="!hasPrev"
        @click="hasPrev && emit('step', -1)"
      >
        <svg
          aria-hidden="true"
          class="size-4 rotate-180"
          fill="none"
          viewBox="0 0 16 16"
        >
          <path
            d="m6 3.5 4.5 4.5L6 12.5"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="1.6"
          />
        </svg>
      </LightboxButton>
      <LightboxButton
        class="pointer-events-auto absolute top-1/2 right-4 hidden -translate-y-1/2 sm:flex"
        label="Next photo"
        :unavailable="!hasNext"
        @click="hasNext && emit('step', 1)"
      >
        <svg
          aria-hidden="true"
          class="size-4"
          fill="none"
          viewBox="0 0 16 16"
        >
          <path
            d="m6 3.5 4.5 4.5L6 12.5"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="1.6"
          />
        </svg>
      </LightboxButton>
      <p
        v-if="image.caption"
        class="absolute inset-x-4 text-center text-sm text-white/80"
        :style="{ top: `${rect.top + rect.height + 18}px` }"
      >
        {{ image.caption }}
      </p>
    </motion.div>
  </div>
</template>
