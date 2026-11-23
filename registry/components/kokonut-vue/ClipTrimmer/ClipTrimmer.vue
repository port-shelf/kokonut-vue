<!--
  Clip Trimmer: a video trim timeline with a filmstrip, handles that snap to whole seconds and a playhead that loops the kept range.
  Ported from Kokonut UI's clip-trimmer (https://kokonutui.com/docs/media/clip-trimmer, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Pause, Play } from '@lucide/vue'
import { computed, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { clamp, formatClock, FRAMES, LABEL_EVERY, PANORAMA, PARTS, SNAP_PX } from './defaults'

type Part = 'start' | 'end' | 'range' | 'seek'

export interface ClipRange {
  start: number
  end: number
}

export interface ClipTrimmerProps {
  /**
   * A wide image the demo pans across to stand in for footage. Swap the
   * preview and filmstrip for your own video and frame grabs.
   */
  src?: string
  alt?: string
  /** Clip length in seconds. */
  duration?: number
  defaultRange?: ClipRange
  /** The shortest clip you can trim to, in seconds. */
  minLength?: number
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<ClipTrimmerProps>(), {
  src: PANORAMA,
  alt: 'A valley road at dusk',
  duration: 12,
  defaultRange: () => ({ start: 2.4, end: 9 }),
  minLength: 1,
})

const emit = defineEmits<{
  /** Called with the new range on mount and whenever the trim changes. */
  rangeChange: [range: ClipRange]
}>()

const range = shallowRef<ClipRange>(props.defaultRange)
const time = shallowRef(props.defaultRange.start)
const playing = shallowRef(false)
const active = shallowRef<Part | null>(null)
const snapped = shallowRef<number | null>(null)
const strip = useTemplateRef<HTMLDivElement>('strip')
let rangeRef = range.value
let timeRef = time.value
let drag: { part: Part, x: number, from: ClipRange, moved: boolean } | null = null

function setRange(next: ClipRange): void {
  rangeRef = next
  range.value = next
}

function setTime(next: number): void {
  timeRef = next
  time.value = next
}

onMounted(() => emit('rangeChange', range.value))
watch(range, next => emit('rangeChange', next), { flush: 'post' })

// Playback loops inside the kept range.
watch(playing, (isPlaying, _previous, onCleanup) => {
  if (!isPlaying)
    return
  let frame = 0
  let last = performance.now()
  const tick = (now: number): void => {
    const { start, end } = rangeRef
    let next = timeRef + (now - last) / 1000
    last = now
    if (next >= end || next < start)
      next = start
    setTime(next)
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  onCleanup(() => cancelAnimationFrame(frame))
}, { flush: 'post' })

function seek(t: number): void {
  setTime(clamp(t, rangeRef.start, rangeRef.end))
}

function pxPerSecond(): number {
  return (strip.value?.getBoundingClientRect().width ?? 1) / props.duration
}

function secondsAt(clientX: number): number {
  const rect = strip.value?.getBoundingClientRect()
  if (!rect)
    return 0
  return clamp(((clientX - rect.left) / rect.width) * props.duration, 0, props.duration)
}

// A handle near a whole second pulls onto it, like a magnet.
function snap(t: number): number {
  const whole = Math.round(t)
  if (Math.abs(whole - t) * pxPerSecond() < SNAP_PX) {
    snapped.value = whole
    return whole
  }
  snapped.value = null
  return t
}

function moveHandle(part: 'start' | 'end', t: number): void {
  const { start, end } = rangeRef
  const next
    = part === 'start'
      ? { start: clamp(snap(t), 0, end - props.minLength), end }
      : { start, end: clamp(snap(t), start + props.minLength, props.duration) }
  setRange(next)
  // The preview shows the frame you're cutting at.
  setTime(part === 'start' ? next.start : next.end)
}

function handlePointerDown(event: PointerEvent): void {
  if (!event.isPrimary || event.button !== 0 || drag)
    return
  const target = event.target as HTMLElement
  const part = (target.closest('[data-part]')?.getAttribute('data-part') ?? 'seek') as Part
  const captor = event.currentTarget as HTMLElement
  captor.setPointerCapture(event.pointerId)
  drag = { part, x: event.clientX, from: range.value, moved: false }
  active.value = part
  if (part === 'start' || part === 'end')
    playing.value = false
  else if (part === 'seek')
    seek(secondsAt(event.clientX))
}

function handlePointerMove(event: PointerEvent): void {
  const d = drag
  if (!d)
    return
  const dx = event.clientX - d.x
  if (Math.abs(dx) > 3)
    d.moved = true
  if (d.part === 'start' || d.part === 'end') {
    moveHandle(d.part, d.from[d.part] + dx / pxPerSecond())
  }
  else if (d.part === 'range' && d.moved) {
    const length = d.from.end - d.from.start
    const start = clamp(d.from.start + dx / pxPerSecond(), 0, props.duration - length)
    setRange({ start, end: start + length })
    seek(timeRef)
  }
  else if (d.part === 'seek') {
    seek(secondsAt(event.clientX))
  }
}

function endDrag(event: PointerEvent): void {
  const d = drag
  if (!d)
    return
  // A tap inside the kept range moves the playhead.
  if (d.part === 'range' && !d.moved)
    seek(secondsAt(event.clientX))
  if (d.part === 'start' || d.part === 'end')
    seek(rangeRef.start)
  drag = null
  active.value = null
  snapped.value = null
}

function handleKeyDown(part: 'start' | 'end', event: KeyboardEvent): void {
  const step = event.shiftKey ? 1 : 0.1
  const moves: Record<string, number> = {
    ArrowLeft: -step,
    ArrowDown: -step,
    ArrowRight: step,
    ArrowUp: step,
    Home: -props.duration,
    End: props.duration,
  }
  const move = moves[event.key]
  if (move === undefined)
    return
  event.preventDefault()
  const { start, end } = rangeRef
  const from = part === 'start' ? start : end
  const t = Math.round((from + move) * 10) / 10
  const next
    = part === 'start'
      ? { start: clamp(t, 0, end - props.minLength), end }
      : { start, end: clamp(t, start + props.minLength, props.duration) }
  setRange(next)
  seek(part === 'start' ? next.start : next.end)
}

function togglePlay(): void {
  if (!playing.value && timeRef >= range.value.end - 0.05)
    seek(range.value.start)
  playing.value = !playing.value
}

function reset(): void {
  setRange({ start: 0, end: props.duration })
  seek(timeRef)
}

function pct(t: number): number {
  return (t / props.duration) * 100
}

const kept = computed(() => range.value.end - range.value.start)
const trimming = computed(() => active.value === 'start' || active.value === 'end')
const ticks = computed(() => Array.from({ length: Math.floor(props.duration) + 1 }, (_, i) => i))
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-lg select-none rounded-3xl border border-zinc-200 bg-white p-4 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
      props.class,
    )"
  >
    <div class="relative aspect-video overflow-hidden rounded-2xl bg-zinc-100 dark:bg-zinc-900">
      <img
        :alt="alt"
        class="pointer-events-none absolute inset-0 h-full w-full object-cover text-transparent"
        decoding="async"
        draggable="false"
        loading="lazy"
        :src="src"
        :style="{ objectPosition: `${pct(time)}% 50%` }"
      >
      <span class="absolute bottom-3 left-3 rounded-full bg-black/55 px-2.5 py-1 font-medium text-[11px] text-white tabular-nums">
        {{ formatClock(time) }}
      </span>
      <button
        :aria-label="playing ? 'Pause' : 'Play'"
        class="absolute right-3 bottom-3 flex size-8 items-center justify-center rounded-full bg-black/55 text-white outline-none transition-colors duration-150 ease-out hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-white"
        type="button"
        @click="togglePlay"
      >
        <Pause v-if="playing" aria-hidden="true" class="size-3.5" fill="currentColor" />
        <Play v-else aria-hidden="true" class="size-3.5 translate-x-px" fill="currentColor" />
      </button>
    </div>

    <div class="mt-5 px-4">
      <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
      <div
        ref="strip"
        class="relative h-14 cursor-pointer touch-none"
        @lostpointercapture="endDrag"
        @pointercancel="endDrag"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="endDrag"
      >
        <!-- Filmstrip: one wide shot, cut into frames. -->
        <div class="absolute inset-0 flex overflow-hidden rounded-lg bg-zinc-200 dark:bg-zinc-800">
          <div
            v-for="i in FRAMES"
            :key="i"
            class="relative h-full flex-1 border-black/10 border-r last:border-r-0"
          >
            <img
              alt=""
              class="pointer-events-none absolute inset-0 h-full w-full object-cover text-transparent"
              decoding="async"
              draggable="false"
              loading="lazy"
              :src="src"
              :style="{ objectPosition: `${((i - 1) / (FRAMES - 1)) * 100}% 50%` }"
            >
          </div>
        </div>

        <!-- What gets cut is dimmed. Full-width layers moved by transform. -->
        <div class="pointer-events-none absolute inset-0 overflow-hidden rounded-lg">
          <div
            class="absolute inset-0 bg-white/75 dark:bg-zinc-950/75"
            :style="{ transform: `translateX(${pct(range.start) - 100}%)` }"
          />
          <div
            class="absolute inset-0 bg-white/75 dark:bg-zinc-950/75"
            :style="{ transform: `translateX(${pct(range.end)}%)` }"
          />
        </div>

        <!-- Playhead -->
        <div
          :class="cn(
            'pointer-events-none absolute -inset-y-1 left-0 w-full transition-opacity duration-150 ease-out',
            trimming ? 'opacity-0' : 'opacity-100',
          )"
          :style="{ transform: `translateX(${pct(time)}%)` }"
        >
          <div class="relative h-full w-px -translate-x-1/2 bg-zinc-900 dark:bg-white">
            <span class="absolute -top-0.5 left-1/2 size-[7px] -translate-x-1/2 rounded-full bg-zinc-900 dark:bg-white" />
          </div>
        </div>

        <!-- Kept range: the frame, its two handles and the drag area. -->
        <div
          :class="cn(
            'absolute inset-y-0 border-orange-600 border-y-[3px]',
            active === 'range' ? 'cursor-grabbing' : 'cursor-grab',
          )"
          data-part="range"
          :style="{
            left: `${pct(range.start)}%`,
            width: `${pct(kept)}%`,
          }"
        >
          <div
            v-for="part in PARTS"
            :key="part"
            :aria-label="part === 'start' ? 'Trim start' : 'Trim end'"
            :aria-valuemax="duration"
            :aria-valuemin="0"
            :aria-valuenow="Math.round(range[part] * 10) / 10"
            :aria-valuetext="`${range[part].toFixed(1)} seconds`"
            :class="cn(
              'group absolute -inset-y-[3px] flex w-4 cursor-ew-resize items-center justify-center bg-orange-600 outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-2 dark:focus-visible:ring-zinc-400 dark:focus-visible:ring-offset-zinc-950',
              part === 'start'
                ? '-left-4 rounded-l-lg'
                : '-right-4 rounded-r-lg',
            )"
            :data-part="part"
            role="slider"
            tabindex="0"
            @keydown="handleKeyDown(part, $event)"
          >
            <span
              :class="cn(
                'h-5 w-[3px] rounded-full bg-white/60 transition-colors duration-150 ease-out',
                active === part && 'bg-white',
              )"
            />
            <!-- The exact cut point, while trimming. -->
            <span
              :class="cn(
                'pointer-events-none absolute -top-8 rounded-md bg-zinc-900 px-1.5 py-0.5 text-[11px] text-white tabular-nums transition-opacity duration-150 ease-out dark:bg-zinc-100 dark:text-zinc-900',
                active === part ? 'opacity-100' : 'opacity-0',
              )"
            >
              {{ formatClock(range[part]) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Ruler: whole seconds, the one a handle snapped to lights up. -->
      <div aria-hidden="true" class="relative mt-2 h-5">
        <span
          v-for="s in ticks"
          :key="s"
          class="absolute top-0 flex -translate-x-1/2 flex-col items-center"
          :style="{ left: `${pct(s)}%` }"
        >
          <span
            :class="cn(
              'w-px transition-colors duration-150 ease-out',
              s % LABEL_EVERY === 0 ? 'h-2' : 'h-1',
              snapped === s
                ? 'bg-orange-600'
                : 'bg-zinc-500',
            )"
          />
          <span
            v-if="s % LABEL_EVERY === 0"
            :class="cn(
              'mt-0.5 text-[10px] tabular-nums transition-colors duration-150 ease-out',
              snapped === s
                ? 'text-orange-700 dark:text-orange-400'
                : 'text-zinc-500 dark:text-zinc-400',
            )"
          >{{ s }}s</span>
        </span>
      </div>
    </div>

    <div class="mt-3 flex items-center justify-between gap-3 px-1 text-sm">
      <p class="text-zinc-500 tabular-nums dark:text-zinc-400">
        <span class="font-medium text-zinc-900 dark:text-zinc-100">{{ kept.toFixed(1) }}s</span> of {{ duration.toFixed(1) }}s
      </p>
      <button
        class="rounded-full px-3 py-1 text-xs text-zinc-500 outline-none transition-colors duration-150 ease-out hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 disabled:pointer-events-none disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100 dark:focus-visible:ring-zinc-400"
        :disabled="range.start === 0 && range.end === duration"
        type="button"
        @click="reset"
      >
        Reset
      </button>
    </div>
  </div>
</template>
