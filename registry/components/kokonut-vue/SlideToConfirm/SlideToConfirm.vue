<!--
  Slide to Confirm：滑到头才确认的付款类控件，松手时过了 90% 或快速甩过半程就提交，确认中转圈，完成后变绿。
  移植自 Kokonut UI 的 slide-to-confirm（https://kokonutui.com/docs/buttons/slide-to-confirm，MIT）。
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ArrowRight, Check } from '@lucide/vue'
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'

export interface SlideToConfirmProps {
  /** What sliding does, e.g. "Slide to pay $48.00". */
  label?: string
  /** Read out while `onConfirm` runs. */
  confirmingLabel?: string
  /** Shown once it's done, e.g. "Paid". */
  doneLabel?: string
  /**
   * The real work. Return a promise to keep the spinner up until it settles;
   * a rejected promise sends the thumb back to the start.
   */
  onConfirm?: () => Promise<unknown> | unknown
  /** Go back to the start this many ms after it's done. `null` stays done. */
  resetAfter?: number | null
  /** Disables sliding. */
  disabled?: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<SlideToConfirmProps>(), {
  label: 'Slide to pay $48.00',
  confirmingLabel: 'Paying',
  doneLabel: 'Paid',
  // Inline: withDefaults is hoisted out of setup, so it can't reference `wait`.
  onConfirm: () => new Promise(resolve => setTimeout(resolve, 1200)),
  resetAfter: 2600,
  disabled: false,
})

type Phase = 'idle' | 'dragging' | 'confirming' | 'done'

const EASE_OUT = [0.23, 1, 0.32, 1] as const
const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const
const HEIGHT = 56
const INSET = 4
const THUMB = HEIGHT - INSET * 2
/** Share of the track the thumb must cross before letting go commits. */
const COMMIT_AT = 0.9
/** A flick this fast (px/s) commits from FLICK_FROM of the way along. */
const FLICK_SPEED = 900
const FLICK_FROM = 0.45
/** How far past either end the thumb stretches, at most. */
const OVERDRAG = 8
/** A press that moves less than this is a tap. */
const TAP_SLOP = 4

function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

// Past the ends the thumb follows less and less, so it stretches instead of
// stopping dead against the edge.
function band(raw: number, max: number): number {
  if (raw > max)
    return max + OVERDRAG * (1 - Math.exp(-(raw - max) / 40))
  if (raw < 0)
    return -OVERDRAG * (1 - Math.exp(raw / 40))
  return raw
}

const phase = ref<Phase>('idle')
const armed = ref(false)
const reduceMotion = useReducedMotion()
const track = useTemplateRef<HTMLDivElement>('track')
const drag = { pointer: 0, from: 0, moved: false }
let run = 0

const x = useMotionValue(0)
const width = useMotionValue(0)
// 0: the ink ends at the thumb. 1: it fills the whole track, thumb and all.
const cover = useMotionValue(0)

function max(): number {
  return Math.max(0, width.get() - THUMB - INSET * 2)
}

// The ink fill runs from the left edge to just past the thumb, so the label
// turns white as the thumb wipes over it. Once committed it floods the rest.
const fillClip = useTransform(
  [x, width, cover],
  ([value, total, covered]: number[]) =>
    `inset(0px ${(1 - covered) * Math.max(0, total - value - INSET - THUMB / 2)}px 0px 0px round ${HEIGHT}px)`,
)
// Hidden at rest, so no ink shows round the thumb before it moves.
const fillOpacity = useTransform(x, value => Math.min(1, value / 20))
const labelOpacity = useTransform([x, width], ([value, total]: number[]) => {
  const progress = value / Math.max(1, total - THUMB - INSET * 2)
  return Math.max(0, 1 - progress * 0.55)
})

let observer: ResizeObserver | undefined
onMounted(() => {
  const el = track.value
  if (!el)
    return
  observer = new ResizeObserver(() => {
    const before = width.get()
    width.set(el.offsetWidth)
    // Keep a thumb that sits at the end at the end when the track resizes.
    if (before > 0 && x.get() >= before - THUMB - INSET * 2)
      x.set(el.offsetWidth - THUMB - INSET * 2)
  })
  observer.observe(el)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  run += 1
})

function spring(velocity = 0): object {
  return reduceMotion.value
    ? { duration: 0.15, ease: EASE_OUT }
    : { type: 'spring' as const, stiffness: 520, damping: 42, velocity }
}

// The ink drains back behind the thumb as it springs home.
function settleBack(velocity = 0): void {
  armed.value = false
  phase.value = 'idle'
  animate(cover, 0, { duration: reduceMotion.value ? 0 : 0.3, ease: EASE_OUT })
  animate(x, 0, spring(velocity))
}

// The reset nobody asked for runs slower, so it reads as a rewind.
function rewind(): void {
  armed.value = false
  phase.value = 'idle'
  const duration = reduceMotion.value ? 0 : 0.6
  animate(cover, 0, { duration: duration * 0.6, ease: EASE_OUT })
  animate(x, 0, { duration, ease: EASE_IN_OUT })
}

// One motion from release to result: the thumb carries on to the end while
// the ink floods the track and the label turns to "Paying", and the work
// starts at once instead of waiting for the thumb to land.
async function commit(velocity: number, glide = false): Promise<void> {
  const mine = ++run
  const alive = (): boolean => run === mine
  phase.value = 'confirming'
  armed.value = true

  const landing = animate(
    x,
    max(),
    glide && !reduceMotion.value
      ? { duration: 0.42, ease: EASE_IN_OUT }
      : spring(velocity),
  )
  const flooding = animate(cover, 1, {
    duration: reduceMotion.value ? 0 : 0.36,
    ease: EASE_OUT,
  })

  try {
    // A floor on the wait, so a fast handler doesn't flash the spinner.
    await Promise.all([props.onConfirm(), wait(800), landing, flooding])
  }
  catch {
    if (alive())
      settleBack()
    return
  }
  if (!alive())
    return
  phase.value = 'done'
  if (props.resetAfter === null)
    return
  await wait(props.resetAfter)
  if (alive())
    rewind()
}

function onPointerDown(event: PointerEvent): void {
  if (props.disabled || phase.value !== 'idle' || event.button !== 0)
    return
  const thumb = event.currentTarget as HTMLButtonElement
  thumb.setPointerCapture(event.pointerId)
  x.stop()
  drag.pointer = event.clientX
  drag.from = x.get()
  drag.moved = false
  phase.value = 'dragging'
}

function onPointerMove(event: PointerEvent): void {
  if (phase.value !== 'dragging')
    return
  const delta = event.clientX - drag.pointer
  if (Math.abs(delta) > TAP_SLOP)
    drag.moved = true
  const raw = drag.from + delta
  x.set(band(raw, max()))
  const isArmed = raw >= max() * COMMIT_AT
  if (isArmed !== armed.value)
    armed.value = isArmed
}

function onPointerUp(): void {
  if (phase.value !== 'dragging')
    return
  if (!drag.moved) {
    phase.value = 'idle'
    return
  }
  const velocity = x.getVelocity()
  const progress = x.get() / Math.max(1, max())
  const flicked = velocity > FLICK_SPEED && progress > FLICK_FROM
  if (progress >= COMMIT_AT || flicked)
    commit(velocity)
  else
    settleBack(velocity)
}

async function onClick(event: MouseEvent): Promise<void> {
  if (props.disabled || phase.value !== 'idle')
    return
  // Enter and Space click with no pointer, and confirm in one go.
  if (event.detail === 0) {
    commit(0, true)
    return
  }
  if (drag.moved || reduceMotion.value)
    return
  // A tap shows which way to go: a short nudge that springs back.
  await animate(x, 28, { duration: 0.18, ease: EASE_OUT })
  animate(x, 0, spring())
}

const done = computed(() => phase.value === 'done')
const busy = computed(() => phase.value === 'confirming')
const stage = computed(() => (busy.value ? 'busy' : done.value ? 'done' : 'slide'))
const stageLabel = computed(() => (busy.value ? `${props.confirmingLabel}…` : done.value ? props.doneLabel : props.label))
</script>

<template>
  <div
    :class="cn('relative w-full max-w-sm select-none', props.class)"
    :data-phase="phase"
  >
    <div
      ref="track"
      :class="cn(
        'relative overflow-hidden rounded-full border',
        'border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900',
        disabled && 'opacity-50',
      )"
      :style="{ height: `${HEIGHT}px` }"
    >
      <!-- The label as it reads on the empty track. Nudged off the thumb by half its width, so it sits between the track and free-space centers and reads as centered. -->
      <motion.span
        aria-hidden="true"
        class="absolute inset-0 flex items-center justify-center whitespace-nowrap pl-6 font-medium text-sm text-zinc-600 dark:text-zinc-400"
        :style="{ opacity: labelOpacity }"
      >
        {{ label }}
      </motion.span>

      <!-- The ink the thumb leaves behind, with the label in white on it. It turns emerald in place when the work is done. -->
      <motion.div
        aria-hidden="true"
        :class="cn(
          'absolute inset-0 transition-colors duration-300 ease-out motion-reduce:transition-none',
          done
            ? 'bg-emerald-600 dark:bg-emerald-500'
            : 'bg-zinc-900 dark:bg-zinc-100',
        )"
        :style="{ clipPath: fillClip, opacity: fillOpacity }"
      >
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.span
            :key="stage"
            :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
            :class="cn(
              'absolute inset-0 flex items-center justify-center gap-2 whitespace-nowrap font-medium text-sm',
              done
                ? 'text-white dark:text-emerald-950'
                : 'text-white dark:text-zinc-900',
              phase === 'idle' || phase === 'dragging' ? 'pl-6' : 'pr-6',
            )"
            :exit="{ opacity: 0, y: -8, filter: 'blur(2px)' }"
            :initial="{ opacity: 0, y: 8, filter: 'blur(2px)' }"
            :transition="reduceMotion ? { duration: 0 } : { duration: 0.26, ease: EASE_OUT }"
          >
            {{ stageLabel }}
          </motion.span>
        </AnimatePresence>
      </motion.div>

      <motion.button
        :aria-disabled="disabled || phase !== 'idle'"
        :aria-label="`${label}. Press Enter to confirm.`"
        :class="cn(
          'absolute flex touch-none items-center justify-center rounded-full outline-none',
          'bg-white text-zinc-900 shadow-[0_1px_2px_rgb(0_0_0/0.12),0_0_0_1px_rgb(0_0_0/0.06)]',
          'dark:bg-zinc-800 dark:text-zinc-100 dark:shadow-[0_1px_2px_rgb(0_0_0/0.5),0_0_0_1px_rgb(255_255_255/0.08)]',
          'focus-visible:ring-2 focus-visible:ring-zinc-500 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-100 dark:focus-visible:ring-zinc-400 dark:focus-visible:ring-offset-zinc-900',
          phase === 'idle' && !disabled && 'cursor-grab',
          phase === 'dragging' && 'cursor-grabbing',
        )"
        :style="{
          x,
          left: `${INSET - 1}px`,
          top: `${INSET - 1}px`,
          width: `${THUMB}px`,
          height: `${THUMB}px`,
        }"
        type="button"
        @click="onClick"
        @pointercancel="onPointerUp"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
      >
        <span class="relative size-5">
          <ArrowRight
            aria-hidden="true"
            :class="cn(
              'absolute inset-0 size-5 transition-[opacity,translate,filter] duration-200 ease-out motion-reduce:transition-none',
              armed && !busy && !done && 'translate-x-0.5',
              (busy || done) && 'translate-x-1.5 opacity-0 blur-[2px]',
            )"
          />
          <Check
            aria-hidden="true"
            :class="cn(
              'absolute inset-0 size-5 text-emerald-600 transition-[opacity,scale,filter] duration-200 ease-out motion-reduce:transition-none dark:text-emerald-400',
              done ? 'scale-100 opacity-100' : 'scale-50 opacity-0 blur-[2px]',
            )"
            :stroke-width="2.5"
          />
          <svg
            aria-hidden="true"
            :class="cn(
              'absolute -inset-0.5 size-6 animate-spin transition-opacity duration-200 [animation-duration:700ms]',
              // Paused, not removed, so it fades out without snapping back.
              busy
                ? 'opacity-100 delay-100'
                : 'opacity-0 [animation-play-state:paused]',
            )"
            viewBox="0 0 24 24"
          >
            <title>Working</title>
            <circle
              class="stroke-zinc-200 dark:stroke-zinc-700"
              cx="12"
              cy="12"
              fill="none"
              r="9"
              stroke-width="2.5"
            />
            <circle
              class="stroke-current"
              cx="12"
              cy="12"
              fill="none"
              r="9"
              stroke-dasharray="14 43"
              stroke-linecap="round"
              stroke-width="2.5"
            />
          </svg>
        </span>
      </motion.button>
    </div>

    <span aria-live="polite" class="sr-only">{{ busy ? `${confirmingLabel}…` : done ? doneLabel : '' }}</span>
  </div>
</template>
