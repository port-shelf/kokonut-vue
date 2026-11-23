<!--
  Photo Straighten: level a crooked photo by dragging a ruler under a fixed centre mark, with Auto to fix the tilt in one tap.
  Ported from Kokonut UI's photo-straighten (https://kokonutui.com/docs/media/photo-straighten, MIT).
-->
<script setup lang="ts">
import type { AnimationPlaybackControls } from 'motion-v'
import type { HTMLAttributes } from 'vue'
import { RotateCcw, Wand2 } from '@lucide/vue'
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from 'motion-v'
import { computed, ref } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { clamp, formatAngle, MAX, PHOTO, PX, rubber, SETTLE, SNAP, THROW, TICKS } from './defaults'

export interface PhotoStraightenProps {
  src?: string
  alt?: string
  /** Width over height of the crop. */
  aspectRatio?: number
  /**
   * How crooked the photo is, in degrees; what Auto corrects. The demo
   * tilts its photo by this much so there is something to fix.
   */
  tilt?: number
  defaultAngle?: number
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<PhotoStraightenProps>(), {
  src: PHOTO,
  alt: 'A lake below mountains',
  aspectRatio: 4 / 3,
  tilt: 4.2,
  defaultAngle: 0,
})

const emit = defineEmits<{
  /** Called with the new angle, in degrees, whenever it changes. */
  angleChange: [degrees: number]
}>()

const reduce = useReducedMotion()
const angle = useMotionValue(props.defaultAngle)
let settle: AnimationPlaybackControls | null = null
let drag: {
  x: number
  from: number
  samples: { x: number, t: number }[]
} | null = null
const value = ref(Math.round(props.defaultAngle * 10) / 10)
const adjusting = ref(false)

// The photo turns by its own tilt plus the correction, and grows just
// enough that no corner of the crop ever shows a gap.
const transform = useTransform(angle, (a) => {
  const ratio = Math.max(props.aspectRatio, 1 / props.aspectRatio)
  const turn = props.tilt + a
  const rad = (Math.abs(turn) * Math.PI) / 180
  const scale = Math.cos(rad) + ratio * Math.sin(rad)
  return `rotate(${turn}deg) scale(${scale})`
})
const rulerX = useTransform(angle, a => -(a + MAX) * PX)

useMotionValueEvent(angle, 'change', (a: number) => {
  const v = Math.round(clamp(a, -MAX, MAX) * 10) / 10
  if (value.value !== v)
    value.value = v
  emit('angleChange', v)
})

function settleTo(to: number): void {
  settle?.stop()
  if (reduce.value) {
    angle.set(to)
    adjusting.value = false
    return
  }
  adjusting.value = true
  settle = animate(angle, to, {
    ...SETTLE,
    onComplete: () => {
      if (!drag)
        adjusting.value = false
    },
  })
}

function handlePointerDown(event: PointerEvent): void {
  if (!event.isPrimary || event.button !== 0 || drag)
    return
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  settle?.stop()
  drag = {
    x: event.clientX,
    from: angle.get(),
    samples: [{ x: event.clientX, t: event.timeStamp }],
  }
  adjusting.value = true
}

function handlePointerMove(event: PointerEvent): void {
  const d = drag
  if (!d)
    return
  // Dragging the ruler left turns the photo clockwise, like a dial.
  angle.set(rubber(d.from - (event.clientX - d.x) / PX))
  d.samples.push({ x: event.clientX, t: event.timeStamp })
  if (d.samples.length > 5)
    d.samples.shift()
}

function endDrag(event: PointerEvent): void {
  const d = drag
  if (!d)
    return
  drag = null
  const first = d.samples[0]!
  const dt = (event.timeStamp - first.t) / 1000
  // Degrees per second at release, from the last few moves.
  const velocity
    = dt > 0 && dt < 0.15 ? -(event.clientX - first.x) / PX / dt : 0
  let to = clamp(angle.get() + velocity * THROW, -MAX, MAX)
  if (Math.abs(to) < SNAP)
    to = 0
  else
    to = Math.round(to * 10) / 10
  settleTo(to)
}

function handleKeyDown(event: KeyboardEvent): void {
  const step = event.shiftKey ? 1 : 0.1
  const moves: Record<string, number> = {
    ArrowLeft: -step,
    ArrowDown: -step,
    ArrowRight: step,
    ArrowUp: step,
  }
  if (event.key === 'Home' || event.key === '0') {
    event.preventDefault()
    settleTo(0)
    return
  }
  const move = moves[event.key]
  if (move === undefined)
    return
  event.preventDefault()
  settle?.stop()
  angle.set(clamp(Math.round((angle.get() + move) * 10) / 10, -MAX, MAX))
}

const level = computed(() => Math.abs(props.tilt + value.value) < 0.05)
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-lg select-none rounded-3xl border border-zinc-200 bg-white p-4 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
      props.class,
    )"
  >
    <div
      class="relative overflow-hidden rounded-2xl bg-zinc-100 dark:bg-zinc-900"
      :style="{ aspectRatio }"
    >
      <motion.div
        class="absolute inset-0"
        :style="{ transform }"
      >
        <img
          :alt="alt"
          class="pointer-events-none absolute inset-0 h-full w-full object-cover text-transparent"
          decoding="async"
          draggable="false"
          loading="lazy"
          :src="src"
        >
      </motion.div>

      <!-- A grid to line the horizon up against, only while adjusting. -->
      <div
        aria-hidden="true"
        :class="cn(
          'pointer-events-none absolute inset-0 transition-opacity duration-200 ease-out',
          adjusting ? 'opacity-100' : 'opacity-0',
        )"
      >
        <span
          v-for="i in [1, 2, 3, 4, 5]"
          :key="`h${i}`"
          :class="cn(
            'absolute inset-x-0 h-px',
            i % 2 === 0 ? 'bg-white/70' : 'bg-white/25',
          )"
          :style="{ top: `${(i / 6) * 100}%` }"
        />
        <span
          v-for="i in [1, 2, 3, 4, 5]"
          :key="`v${i}`"
          :class="cn(
            'absolute inset-y-0 w-px',
            i % 2 === 0 ? 'bg-white/70' : 'bg-white/25',
          )"
          :style="{ left: `${(i / 6) * 100}%` }"
        />
      </div>

      <span
        :class="cn(
          'absolute top-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-medium text-white transition-colors duration-200 ease-out',
          level ? 'bg-emerald-700/95' : 'bg-black/55',
        )"
      >
        {{ level ? 'Level' : 'Crooked' }}
      </span>
    </div>

    <div class="mt-4 flex items-center justify-between px-1">
      <button
        class="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-zinc-600 transition-colors duration-150 ease-out outline-none hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:text-zinc-400 dark:focus-visible:ring-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
        type="button"
        @click="settleTo(-tilt)"
      >
        <Wand2
          aria-hidden="true"
          class="size-3.5"
        />
        Auto
      </button>
      <span
        :class="cn(
          'text-sm font-medium tabular-nums transition-colors duration-200 ease-out',
          level && 'text-emerald-700 dark:text-emerald-400',
        )"
      >
        {{ formatAngle(value) }}
      </span>
      <button
        class="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-zinc-600 transition-colors duration-150 ease-out outline-none hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-500 disabled:pointer-events-none disabled:opacity-40 dark:text-zinc-400 dark:focus-visible:ring-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
        :disabled="value === 0"
        type="button"
        @click="settleTo(0)"
      >
        <RotateCcw
          aria-hidden="true"
          class="size-3.5"
        />
        Reset
      </button>
    </div>

    <!-- The ruler slides under a fixed centre mark. The focus ring sits on this wrapper: the slider's own mask-image would clip a ring drawn on it. -->
    <div class="mt-2 rounded-lg has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-zinc-500 dark:has-[:focus-visible]:ring-zinc-400">
      <!-- eslint-disable-next-line vue-a11y/interactive-supports-focus -->
      <div
        aria-label="Straighten"
        :aria-valuemax="MAX"
        :aria-valuemin="-MAX"
        :aria-valuenow="value"
        :aria-valuetext="formatAngle(value)"
        class="relative h-12 cursor-ew-resize touch-none overflow-hidden rounded-lg outline-none [mask-image:linear-gradient(to_right,transparent,black_20%,black_80%,transparent)]"
        role="slider"
        tabindex="0"
        @dblclick="settleTo(0)"
        @keydown="handleKeyDown"
        @lostpointercapture="endDrag"
        @pointercancel="endDrag"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="endDrag"
      >
        <motion.div
          class="absolute top-0 left-1/2 h-full"
          :style="{ x: rulerX, width: `${MAX * 2 * PX}px` }"
        >
          <span
            v-for="deg in TICKS"
            :key="deg"
            class="absolute top-2 flex -translate-x-1/2 flex-col items-center"
            :style="{ left: `${(deg + MAX) * PX}px` }"
          >
            <span
              :class="cn(
                'w-px',
                // Zero is the reference mark, in the level colour.
                deg === 0 && 'h-3 bg-emerald-600 dark:bg-emerald-400',
                deg !== 0
                  && (deg % 5 === 0
                    ? 'h-3 bg-zinc-500'
                    : 'h-2 bg-zinc-500'),
              )"
            />
            <span
              v-if="deg % 15 === 0"
              :class="cn(
                'mt-1 text-[10px] tabular-nums',
                deg === 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-zinc-500 dark:text-zinc-400',
              )"
            >{{ deg }}</span>
          </span>
        </motion.div>
        <span
          aria-hidden="true"
          class="absolute top-1 left-1/2 h-5 w-0.5 -translate-x-1/2 rounded-full bg-zinc-900 dark:bg-zinc-100"
        />
      </div>
    </div>
  </div>
</template>
