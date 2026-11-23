<!--
  Focal Point Picker: set where a photo's subject is and see every crop follow it live. Hover a crop to see what it cuts.
  Ported from Kokonut UI's focal-point-picker (https://kokonutui.com/docs/media/focal-point-picker, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { FocalCrop, FocalPoint } from './defaults'
import { computed, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import CropCorners from './CropCorners.vue'
import { clamp, cropWindow, DEFAULT_CROPS, EASE, pct, PHOTO } from './defaults'

export interface FocalPointPickerProps {
  src?: string
  alt?: string
  /** The image's natural width over height. */
  imageRatio?: number
  defaultValue?: FocalPoint
  /** The crops your layouts use; each previews the point live. */
  crops?: FocalCrop[]
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<FocalPointPickerProps>(), {
  src: PHOTO,
  alt: 'Peaks above a sea of clouds',
  imageRatio: 3 / 2,
  defaultValue: () => ({ x: 0.68, y: 0.38 }),
  crops: () => DEFAULT_CROPS,
})

const emit = defineEmits<{
  /** Called with the new point on mount and whenever it changes. */
  valueChange: [point: FocalPoint]
}>()

const point = shallowRef<FocalPoint>(props.defaultValue)
const dragging = shallowRef(false)
// The crop whose window is drawn on the source, from hovering its preview.
const shown = shallowRef<number | null>(null)
// A click glides the point; a drag follows the finger exactly.
const gliding = shallowRef(false)
const frame = useTemplateRef<HTMLDivElement>('frame')
const pointButton = useTemplateRef<HTMLButtonElement>('pointButton')

onMounted(() => emit('valueChange', point.value))
watch(point, next => emit('valueChange', next), { flush: 'post' })

function pointAt(clientX: number, clientY: number): FocalPoint {
  const rect = frame.value?.getBoundingClientRect()
  if (!rect)
    return point.value
  return {
    x: clamp((clientX - rect.left) / rect.width, 0, 1),
    y: clamp((clientY - rect.top) / rect.height, 0, 1),
  }
}

function handlePointerDown(event: PointerEvent): void {
  if (!event.isPrimary || event.button !== 0)
    return
  const captor = event.currentTarget as HTMLElement
  captor.setPointerCapture(event.pointerId)
  const onPoint = pointButton.value?.contains(event.target as Node)
  gliding.value = !onPoint
  dragging.value = true
  point.value = pointAt(event.clientX, event.clientY)
}

function handlePointerMove(event: PointerEvent): void {
  if (!dragging.value)
    return
  gliding.value = false
  point.value = pointAt(event.clientX, event.clientY)
}

function endDrag(): void {
  dragging.value = false
}

function handleKeyDown(event: KeyboardEvent): void {
  const step = event.shiftKey ? 0.1 : 0.01
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  }
  const move = moves[event.key]
  if (!move)
    return
  event.preventDefault()
  gliding.value = false
  const p = point.value
  point.value = {
    x: clamp(Math.round((p.x + move[0]) * 100) / 100, 0, 1),
    y: clamp(Math.round((p.y + move[1]) * 100) / 100, 0, 1),
  }
}

function handleCropEnter(event: PointerEvent, i: number): void {
  if (event.pointerType === 'mouse')
    shown.value = i
}

const glide = computed(() => (gliding.value ? `transform 280ms ${EASE}` : 'none'))
const shownCrop = computed(() => (shown.value === null ? null : cropWindow(point.value, props.imageRatio, props.crops[shown.value].ratio)))
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-xl select-none rounded-3xl border border-zinc-200 bg-white p-4 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
      props.class,
    )"
  >
    <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
    <div
      ref="frame"
      class="relative cursor-crosshair touch-none overflow-hidden rounded-2xl bg-zinc-100 dark:bg-zinc-900"
      :style="{ aspectRatio: imageRatio }"
      @lostpointercapture="endDrag"
      @pointercancel="endDrag"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="endDrag"
    >
      <img
        :alt="alt"
        class="pointer-events-none absolute inset-0 h-full w-full object-cover text-transparent"
        decoding="async"
        draggable="false"
        loading="lazy"
        :src="src"
      >

      <!-- The hovered crop's window: everything it cuts is dimmed. -->
      <div
        aria-hidden="true"
        :class="cn(
          'pointer-events-none absolute shadow-[0_0_0_9999px_rgb(0_0_0/0.45)] outline outline-1 outline-white/60 transition-[left,top,width,height,opacity] duration-200',
          shownCrop ? 'opacity-100' : 'opacity-0',
        )"
        :style="{
          left: pct(shownCrop?.left ?? 0),
          top: pct(shownCrop?.top ?? 0),
          width: pct(shownCrop?.w ?? 1),
          height: pct(shownCrop?.h ?? 1),
          transitionTimingFunction: EASE,
        }"
      >
        <CropCorners class="inset-1.5" />
      </div>

      <!-- Full-size layer moved by the point, so dragging skips layout. -->
      <div
        class="pointer-events-none absolute inset-0"
        :style="{
          transform: `translate(${point.x * 100}%, ${point.y * 100}%)`,
          transition: glide,
        }"
      >
        <button
          ref="pointButton"
          :aria-label="`Focal point, ${pct(point.x)} from the left, ${pct(point.y)} from the top. Move with the arrow keys.`"
          :class="cn(
            'pointer-events-auto absolute top-0 left-0 size-10 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black/40',
            dragging && 'cursor-grabbing',
          )"
          type="button"
          @keydown="handleKeyDown"
        >
          <!-- Hairline crosshair, open at the centre around the dot. -->
          <span class="absolute inset-0 drop-shadow-[0_0_1px_rgb(0_0_0/0.7)]">
            <span class="absolute top-1/2 left-0 h-px w-[15px] -translate-y-1/2 bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.5)]" />
            <span class="absolute top-1/2 right-0 h-px w-[15px] -translate-y-1/2 bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.5)]" />
            <span class="absolute top-0 left-1/2 h-[15px] w-px -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.5)]" />
            <span class="absolute bottom-0 left-1/2 h-[15px] w-px -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.5)]" />
          </span>
          <span class="absolute top-1/2 left-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange-600 shadow-[0_0_0_3px_rgb(0_0_0/0.5)] ring-1 ring-white" />
        </button>
      </div>
    </div>

    <div class="mt-4 flex items-end gap-3">
      <button
        v-for="(crop, i) in crops"
        :key="crop.label"
        class="group min-w-0 text-left outline-none"
        :style="{ flex: `${crop.ratio} 1 0` }"
        type="button"
        @blur="shown = null"
        @focus="shown = i"
        @pointerenter="handleCropEnter($event, i)"
        @pointerleave="shown = null"
      >
        <span
          :class="cn(
            'relative block overflow-hidden rounded-lg bg-zinc-100 ring-offset-2 transition-shadow duration-150 ease-out group-focus-visible:ring-2 group-focus-visible:ring-zinc-500 dark:bg-zinc-900 dark:ring-offset-zinc-950',
            shown === i && 'ring-2 ring-zinc-900 dark:ring-zinc-100',
          )"
          :style="{ aspectRatio: crop.ratio }"
        >
          <img
            alt=""
            class="pointer-events-none absolute inset-0 h-full w-full object-cover text-transparent"
            decoding="async"
            draggable="false"
            loading="lazy"
            :src="src"
            :style="{
              objectPosition: cropWindow(point, imageRatio, crop.ratio).position,
              transition: gliding
                ? `object-position 280ms ${EASE}`
                : 'none',
            }"
          >
          <CropCorners class="inset-1" />
        </span>
        <span class="mt-1.5 block truncate text-xs text-zinc-500 dark:text-zinc-400">
          {{ crop.label }}
        </span>
      </button>
    </div>

    <div class="mt-3 flex items-center justify-between gap-3 border-zinc-200 border-t pt-3 text-xs dark:border-zinc-800">
      <span class="text-zinc-500 dark:text-zinc-400">
        Drag the point, or hover a crop to see it
      </span>
      <code class="shrink-0 font-mono text-zinc-900 tabular-nums dark:text-zinc-100">
        {{ pct(point.x) }} {{ pct(point.y) }}
      </code>
    </div>
  </div>
</template>
