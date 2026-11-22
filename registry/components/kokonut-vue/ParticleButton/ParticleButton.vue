<!--
  Particle Button: a status button for async actions. Return a promise from `onClick` and the label crossfades to a spinner, then to a drawn check with a burst of particles, or to an error with a shake. The width follows every label.
  Ported from Kokonut UI's particle-button (https://kokonutui.com/docs/buttons/particle-button, MIT).
-->
<script setup lang="ts">
import type { Component, ComponentPublicInstance, HTMLAttributes } from 'vue'
import type { ParticleButtonStatus } from '.'
import type { ButtonVariants } from '@/registry/kokonut-vue/ui/button'
import { AlertCircle } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig, useAnimationControls, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { buttonVariants } from '@/registry/kokonut-vue/ui/button'
import ParticleBurst from './ParticleBurst.vue'

export interface ParticleButtonProps {
  /** Button style, from the shadcn-vue `buttonVariants`. */
  variant?: ButtonVariants['variant']
  /** Button size, from the shadcn-vue `buttonVariants`. */
  size?: ButtonVariants['size']
  /**
   * Return a promise to show the pending state until it settles. A rejected
   * promise shows the error state. A plain click goes straight to success.
   */
  onClick?: (event: MouseEvent) => unknown
  /** Controlled status. Without it the button tracks `onClick` itself. */
  status?: ParticleButtonStatus
  /** How long (ms) the success state shows before going back to idle. */
  successDuration?: number
  /** How long (ms) the error state shows. Longer than success, so it can be read. */
  errorDuration?: number
  /** Label while pending. Use the `pending` slot for rich content. */
  pendingLabel?: string
  /** Label on success. Use the `success` slot for rich content. */
  successLabel?: string
  /** Label on error. Use the `error` slot for rich content. */
  errorLabel?: string
  /** Icon component (e.g. from `@lucide/vue`) rendered after the idle label. Use the `icon` slot for anything richer. */
  icon?: Component
  /** Fire the particle burst on success. */
  particles?: boolean
  /** Disables the button. */
  disabled?: boolean
  /** Extra classes merged onto the button element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ParticleButtonProps>(), {
  successDuration: 1600,
  errorDuration: 3200,
  pendingLabel: 'Saving',
  successLabel: 'Saved',
  errorLabel: 'Try again',
  particles: true,
})

const emit = defineEmits<{
  /** Fires when the action succeeds, alongside the burst. */
  success: []
  /** Fires with the rejection reason when the action fails. */
  error: [error: unknown]
}>()

defineSlots<{
  /** Idle label. Defaults to "Save changes". */
  default?: () => unknown
  /** Content while pending, after the spinner. Replaces `pendingLabel`. */
  pending?: () => unknown
  /** Content on success, after the check. Replaces `successLabel`. */
  success?: () => unknown
  /** Content on error, after the alert icon. Replaces `errorLabel`. */
  error?: () => unknown
  /** Icon rendered after the idle label. Replaces `icon`. */
  icon?: () => unknown
}>()

const EASE_OUT = [0.23, 1, 0.32, 1] as const
const LABEL_TRANSITION = { duration: 0.2, ease: EASE_OUT }
const WIDTH_TRANSITION = { type: 'spring', duration: 0.35, bounce: 0 } as const
const SHAKE = { x: [0, -5, 5, -3, 3, 0] }
/** A computed colour with zero alpha: rgba(0, 0, 0, 0) or oklch(… / 0). */
const ZERO_ALPHA = /[,/]\s*0\)$/

const internalStatus = ref<ParticleButtonStatus>('idle')
const status = computed<ParticleButtonStatus>(() => props.status ?? internalStatus.value)
const burst = ref<{ id: number, originX: number, color: string } | null>(null)
const width = ref<number | undefined>()

const buttonRef = useTemplateRef<ComponentPublicInstance>('button')
const contentRef = useTemplateRef<ComponentPublicInstance>('content')
const shake = useAnimationControls()
const shouldReduceMotion = useReducedMotion()
let pressX: number | null = null
let resetTimer: ReturnType<typeof setTimeout> | undefined
let run = 0
let stopMeasuring: (() => void) | undefined

// Chips take the button's fill; outline, ghost and link buttons have none, so
// those burst in the text color instead.
function burstColor(button: HTMLElement): string {
  const style = getComputedStyle(button)
  const fill = style.backgroundColor
  const clear = fill === 'transparent' || ZERO_ALPHA.test(fill)
  return clear ? style.color : fill
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return typeof value === 'object' && value !== null && typeof (value as PromiseLike<unknown>).then === 'function'
}

// The button's width follows its content. The entering label is measured on
// every change and the outer width springs to it, so it never jumps. The
// leaving label is skipped: it floats out on top, out of the flow.
function startMeasuring(): (() => void) | undefined {
  const button = buttonRef.value?.$el as HTMLElement | undefined
  const content = contentRef.value?.$el as HTMLElement | undefined
  if (!(button && content))
    return
  const current = status.value
  const measure = (): void => {
    const labels = content.querySelectorAll<HTMLElement>(`[data-label="${current}"]`)
    const label = labels.item(labels.length - 1)
    if (!label)
      return
    const style = getComputedStyle(button)
    const chrome = Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight)
      + Number.parseFloat(style.borderLeftWidth) + Number.parseFloat(style.borderRightWidth)
    width.value = Math.ceil(label.scrollWidth + chrome)
  }
  measure()
  const observer = new ResizeObserver(measure)
  observer.observe(content)
  return () => observer.disconnect()
}

function remeasure(): void {
  stopMeasuring?.()
  stopMeasuring = startMeasuring()
}

onMounted(remeasure)
watch(status, remeasure, { flush: 'post' })

// Success fires the burst and error shakes, whether the status came from
// `onClick` or from the `status` prop.
watch(status, (next) => {
  const button = buttonRef.value?.$el as HTMLElement | undefined
  if (next === 'success' && props.particles && !shouldReduceMotion.value && button) {
    burst.value = {
      id: Date.now(),
      originX: pressX ?? button.offsetWidth / 2,
      color: burstColor(button),
    }
  }
  if (next === 'error' && !shouldReduceMotion.value)
    shake.start(SHAKE, { duration: 0.32, ease: 'easeOut' })
}, { flush: 'post' })

onBeforeUnmount(() => {
  clearTimeout(resetTimer)
  stopMeasuring?.()
})

function settle(next: 'success' | 'error'): void {
  internalStatus.value = next
  resetTimer = setTimeout(() => {
    internalStatus.value = 'idle'
    resetTimer = undefined
  }, next === 'success' ? props.successDuration : props.errorDuration)
}

function handleClick(event: MouseEvent): void {
  if (status.value === 'pending')
    return
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  // Keyboard clicks report 0,0, so they burst from the center.
  pressX = event.clientX === 0 && event.clientY === 0 ? null : event.clientX - rect.left

  clearTimeout(resetTimer)
  resetTimer = undefined

  const result = props.onClick?.(event)
  if (event.defaultPrevented || props.status !== undefined)
    return

  if (!isPromiseLike(result)) {
    settle('success')
    emit('success')
    return
  }

  run += 1
  const mine = run
  internalStatus.value = 'pending'
  Promise.resolve(result).then(
    () => {
      if (mine === run) {
        settle('success')
        emit('success')
      }
    },
    (error: unknown) => {
      if (mine === run) {
        settle('error')
        emit('error', error)
      }
    },
  )
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <!-- Outside the button, so it isn't read twice as part of its name. -->
    <span aria-live="polite" class="sr-only">
      <template v-if="status === 'pending'"><slot name="pending">{{ pendingLabel }}</slot></template>
      <template v-else-if="status === 'success'"><slot name="success">{{ successLabel }}</slot></template>
      <template v-else-if="status === 'error'"><slot name="error">{{ errorLabel }}</slot></template>
    </span>
    <motion.button
      ref="button"
      type="button"
      v-bind="$attrs"
      :animate="width === undefined ? undefined : { width }"
      :aria-busy="status === 'pending' || undefined"
      :aria-disabled="status === 'pending' || undefined"
      :class="cn(
        buttonVariants({ variant, size }),
        'group/status relative overflow-visible',
        'transition-[background-color,color,opacity] duration-200 ease-out',
        status === 'error' && 'bg-red-600 text-white hover:bg-red-600/90 dark:bg-red-500 dark:text-white dark:hover:bg-red-500/90',
        props.class,
      )"
      :data-status="status"
      :disabled="disabled"
      :transition="shouldReduceMotion ? { duration: 0 } : WIDTH_TRANSITION"
      @click="handleClick"
    >
      <ParticleBurst
        v-if="burst"
        :key="burst.id"
        :color="burst.color"
        :origin-x="burst.originX"
        @done="burst = null"
      />
      <!-- Clips the sliding labels to the button's box (the -my/py pair stretches it to full height) while the canvas can still overflow. -->
      <motion.span
        ref="content"
        :animate="shake"
        class="relative -my-2 flex items-center justify-center self-stretch overflow-hidden py-2"
      >
        <!-- The entering label keeps its place in the flow (and so the measured width); the leaving one floats out on top of it. -->
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.span
            :key="status"
            class="inline-flex shrink-0 items-center gap-2 whitespace-nowrap"
            :data-label="status"
            :initial="{ opacity: 0, y: 8, filter: 'blur(2px)' }"
            :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
            :exit="{ opacity: 0, y: -8, filter: 'blur(2px)' }"
            :transition="LABEL_TRANSITION"
          >
            <template v-if="status === 'pending'">
              <svg aria-hidden="true" class="animate-spin [animation-duration:700ms]" fill="none" viewBox="0 0 16 16">
                <circle cx="8" cy="8" opacity="0.25" r="6" stroke="currentColor" stroke-width="2" />
                <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" stroke-linecap="round" stroke-width="2" />
              </svg>
              <slot name="pending">
                {{ pendingLabel }}
              </slot>
            </template>
            <template v-else-if="status === 'success'">
              <svg aria-hidden="true" fill="none" viewBox="0 0 16 16">
                <motion.path
                  tabindex="-1"
                  d="M3.5 8.5 6.5 11.5 12.5 4.5"
                  stroke="currentColor"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  :initial="{ pathLength: 0 }"
                  :animate="{ pathLength: 1 }"
                  :transition="{ duration: 0.3, delay: 0.08, ease: EASE_OUT }"
                />
              </svg>
              <slot name="success">
                {{ successLabel }}
              </slot>
            </template>
            <template v-else-if="status === 'error'">
              <AlertCircle aria-hidden="true" />
              <slot name="error">
                {{ errorLabel }}
              </slot>
            </template>
            <template v-else>
              <slot v-if="$slots.default" />
              <template v-else>
                Save changes
              </template>
              <slot name="icon">
                <component :is="icon" v-if="icon" />
              </slot>
            </template>
          </motion.span>
        </AnimatePresence>
      </motion.span>
    </motion.button>
  </MotionConfig>
</template>
