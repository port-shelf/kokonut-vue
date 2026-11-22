<!--
  Hold Button：按住才确认。填充跟着按压进度走，提前松手按进度退回，按满后整个按钮变实心，文案滚动成画出来的对勾。
  移植自 Kokonut UI 的 hold-button（https://kokonutui.com/docs/buttons/hold-button，MIT）。
-->
<script setup lang="ts">
import type { AnimationPlaybackControls } from 'motion-v'
import type { Component, HTMLAttributes } from 'vue'
import type { HoldButtonVariant } from '.'
import { Archive, Ban, LogOut, Send, Trash2 } from '@lucide/vue'
import { animate, AnimatePresence, motion, MotionConfig, useMotionValue, useReducedMotion, useTransform } from 'motion-v'
import { computed, onBeforeUnmount, ref } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { holdButtonVariants } from '.'

export interface HoldButtonProps {
  /** Colour and default wording: red (delete), green (archive), blue (send), orange (sign out) or grey (block). */
  variant?: HoldButtonVariant
  /** How long (ms) the button has to be held. */
  holdDuration?: number
  /** Label while holding. Use the `holding` slot for rich content. */
  holdingLabel?: string
  /** Label once the hold completes. Use the `complete` slot for rich content. */
  completeLabel?: string
  /** How long (ms) the complete state shows before resetting. 0 keeps it. */
  resetAfter?: number
  /** Disables the button; holding does nothing. */
  disabled?: boolean
  /** Native `type` of the button element. */
  type?: 'button' | 'submit' | 'reset'
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<HoldButtonProps>(), {
  variant: 'red',
  holdDuration: 1200,
  holdingLabel: 'Keep holding',
  resetAfter: 1800,
  type: 'button',
})

const emit = defineEmits<{
  /** Fires once the button has been held for the full `holdDuration`. A short click or an early release never fires it. */
  holdComplete: []
}>()

defineSlots<{
  /** Idle label. Defaults to a verb that matches the variant. */
  default?: () => unknown
  /** Label while holding. Replaces `holdingLabel`. */
  holding?: () => unknown
  /** Label once the hold completes. Replaces `completeLabel`. */
  complete?: () => unknown
}>()

type Phase = 'idle' | 'holding' | 'complete'

const VARIANT_DEFAULTS: Record<HoldButtonVariant, { icon: Component, label: string, completeLabel: string }> = {
  red: { icon: Trash2, label: 'Hold to delete', completeLabel: 'Deleted' },
  green: { icon: Archive, label: 'Hold to archive', completeLabel: 'Archived' },
  blue: { icon: Send, label: 'Hold to send', completeLabel: 'Sent' },
  orange: { icon: LogOut, label: 'Hold to sign out', completeLabel: 'Signed out' },
  grey: { icon: Ban, label: 'Hold to block', completeLabel: 'Blocked' },
}

const HOLD_KEYS = new Set([' ', 'Enter'])
const EASE_OUT = [0.23, 1, 0.32, 1] as const
const LABEL_TRANSITION = { duration: 0.2, ease: EASE_OUT }
/** Time (ms) a full fill takes to drain after an early release. */
const DRAIN_MS = 300
/** The holding label waits this long (ms), so a quick tap doesn't flicker it. */
const LABEL_DELAY_MS = 150

const phase = ref<Phase>('idle')
const showHoldingLabel = ref(false)
const progress = useMotionValue(0)
const clipPath = useTransform(progress, p => `inset(0 ${(1 - p) * 100}% 0 0)`)
const shouldReduceMotion = useReducedMotion()
let animation: AnimationPlaybackControls | undefined
let labelTimer: ReturnType<typeof setTimeout> | undefined
let resetTimer: ReturnType<typeof setTimeout> | undefined

const defaults = computed(() => VARIANT_DEFAULTS[props.variant])

onBeforeUnmount(() => {
  animation?.stop()
  clearTimeout(labelTimer)
  clearTimeout(resetTimer)
})

function updatePhase(next: Phase): void {
  phase.value = next
  clearTimeout(labelTimer)
  labelTimer = undefined
  if (next === 'holding')
    labelTimer = setTimeout(() => showHoldingLabel.value = true, LABEL_DELAY_MS)
  else
    showHoldingLabel.value = false
}

function complete(): void {
  updatePhase('complete')
  emit('holdComplete')
  if (props.resetAfter > 0) {
    resetTimer = setTimeout(() => {
      resetTimer = undefined
      progress.set(0)
      updatePhase('idle')
    }, props.resetAfter)
  }
}

function startHold(): void {
  if (phase.value !== 'idle' || props.disabled)
    return
  updatePhase('holding')
  animation?.stop()
  // Picks up from wherever a previous drain left the fill.
  const remaining = (1 - progress.get()) * props.holdDuration
  animation = animate(progress, 1, {
    duration: remaining / 1000,
    ease: 'linear',
    onComplete: () => {
      if (phase.value === 'holding')
        complete()
    },
  })
}

function endHold(): void {
  if (phase.value !== 'holding')
    return
  updatePhase('idle')
  animation?.stop()
  // A near miss visibly unwinds; a short tap barely moves.
  animation = animate(progress, 0, {
    duration: shouldReduceMotion.value ? 0 : (progress.get() * DRAIN_MS) / 1000,
    ease: EASE_OUT,
  })
}

function onPointerDown(event: PointerEvent): void {
  if (event.button !== 0)
    return
  // Touch pointers are captured implicitly, which would keep the hold
  // going after the finger slides off. Release so pointerleave cancels it.
  const target = event.currentTarget as HTMLButtonElement
  if (target.hasPointerCapture(event.pointerId))
    target.releasePointerCapture(event.pointerId)
  startHold()
}

function onKeyDown(event: KeyboardEvent): void {
  if (HOLD_KEYS.has(event.key)) {
    // Stops Enter from firing click and Space from scrolling.
    event.preventDefault()
    if (!event.repeat)
      startHold()
  }
}

function onKeyUp(event: KeyboardEvent): void {
  if (HOLD_KEYS.has(event.key))
    endHold()
}

/** Which label is showing; a hold shorter than LABEL_DELAY_MS keeps the idle one. */
const labelKey = computed<Phase>(() => phase.value === 'holding' && !showHoldingLabel.value ? 'idle' : phase.value)
const completeText = computed(() => props.completeLabel ?? defaults.value.completeLabel)
</script>

<template>
  <MotionConfig reduced-motion="user">
    <button
      :class="cn(holdButtonVariants({ variant }), props.class)"
      :type="type"
      :disabled="disabled"
      :aria-disabled="phase === 'complete' || undefined"
      :data-complete="phase === 'complete' || undefined"
      :data-holding="phase === 'holding' || undefined"
      @blur="endHold"
      @keydown="onKeyDown"
      @keyup="onKeyUp"
      @pointercancel="endHold"
      @pointerdown="onPointerDown"
      @pointerleave="endHold"
      @pointerup="endHold"
    >
      <!-- The fill is the button's ink at low strength, revealed left to right. It hides once the whole button turns solid. -->
      <motion.span
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 bg-current/15 transition-opacity duration-150 group-data-complete/hold:opacity-0 dark:bg-current/20"
        :style="{ clipPath }"
      />
      <span class="relative flex items-center justify-center overflow-hidden">
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.span
            :key="labelKey"
            class="inline-flex items-center gap-2 whitespace-nowrap"
            :initial="{ opacity: 0, y: 10, filter: 'blur(2px)' }"
            :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
            :exit="{ opacity: 0, y: -10, filter: 'blur(2px)' }"
            :transition="LABEL_TRANSITION"
          >
            <svg v-if="labelKey === 'complete'" aria-hidden="true" class="size-4" fill="none" viewBox="0 0 16 16">
              <motion.path
                tabindex="-1"
                d="M3.5 8.5 6.5 11.5 12.5 4.5"
                stroke="currentColor"
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                :initial="{ pathLength: 0 }"
                :animate="{ pathLength: 1 }"
                :transition="{ duration: 0.3, delay: 0.1, ease: EASE_OUT }"
              />
            </svg>
            <component :is="defaults.icon" v-else aria-hidden="true" class="size-4" />
            <slot v-if="labelKey === 'complete'" name="complete">{{ completeText }}</slot>
            <slot v-else-if="labelKey === 'holding'" name="holding">{{ holdingLabel }}</slot>
            <slot v-else>{{ defaults.label }}</slot>
          </motion.span>
        </AnimatePresence>
      </span>
      <span aria-live="polite" class="sr-only">{{ phase === 'complete' ? completeText : '' }}</span>
    </button>
  </MotionConfig>
</template>
