<!--
  Team Selector: seat picker with a scrubbable number, generated avatars and an optional rolling price line.
  Ported from Kokonut UI's team-selector (https://kokonutui.com/docs/inputs/team-selector, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Seat, TeamMember } from './team'
import { Minus, Plus } from '@lucide/vue'
import { animate, AnimatePresence, motion, MotionConfig, useMotionValue, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import RollingText from './RollingText.vue'
import SeatAvatar from './SeatAvatar.vue'
import {
  animations,
  AVATAR_OVERLAP,
  DEFAULT_MEMBERS,
  EASE_OUT,
  ROLL_DISTANCE,
  RUBBER_BAND_PX,
  SCRUB_STEP_PX,
  SHAKE_DURATION_MS,
  SNAP_BACK,
  STEPPER_BUTTON_CLASS,
  VISIBLE_AVATARS,
} from './team'

export interface TeamSelectorProps {
  /** Known people. Seats beyond this list show as open, numbered slots. */
  members?: TeamMember[]
  defaultValue?: number
  /** Controlled seat count. Pair it with `onChange`. */
  value?: number
  /** Smallest allowed seat count. Defaults to 1. */
  min?: number
  /** Largest allowed seat count, independent of `members`. Defaults to 12. */
  max?: number
  label?: string
  /** When set, shows the per-seat price and the monthly total. */
  pricePerSeat?: number
  /** ISO 4217 code for the price line. Defaults to "USD". */
  currency?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<TeamSelectorProps>(), {
  members: () => DEFAULT_MEMBERS,
  defaultValue: 3,
  value: undefined,
  min: 1,
  max: 12,
  label: 'Team size',
  pricePerSeat: undefined,
  currency: 'USD',
})

const emit = defineEmits<{
  /** Called with the new seat count whenever it changes. */
  'change': [size: number]
  /** Called with the new seat count, so `v-model:value` works. */
  'update:value': [size: number]
}>()

const labelId = useId()
const upperBound = computed(() => Math.max(props.min, props.max))
function clampCount(count: number): number {
  return Math.min(Math.max(count, props.min), upperBound.value)
}
const internalCount = ref(clampCount(props.defaultValue))
const count = computed(() => clampCount(props.value ?? internalCount.value))
const direction = ref<1 | -1>(1)
// Direction follows every change, including a controlled `value` set from
// outside. The watcher runs before render, so the new digits never draw with
// the old direction.
watch(count, (next, previous) => {
  direction.value = next > previous ? 1 : -1
})

const isVibrating = ref(false)
const isScrubbing = ref(false)
let vibrationTimeout: ReturnType<typeof setTimeout> | null = null
let scrub: { id: number, startX: number, startCount: number } | null = null
const stretchX = useMotionValue(0)
const prefersReducedMotion = useReducedMotion()

onBeforeUnmount(() => {
  if (vibrationTimeout)
    clearTimeout(vibrationTimeout)
})

function triggerVibration(): void {
  if (prefersReducedMotion.value || vibrationTimeout)
    return
  isVibrating.value = true
  vibrationTimeout = setTimeout(() => {
    isVibrating.value = false
    vibrationTimeout = null
  }, SHAKE_DURATION_MS)
}

function changeCount(next: number): void {
  const clamped = clampCount(next)
  if (clamped === count.value)
    return
  if (props.value === undefined)
    internalCount.value = clamped
  emit('change', clamped)
  emit('update:value', clamped)
}

/** Steps by `delta`, or shakes when the step would cross a bound. */
function step(delta: number): void {
  const next = count.value + delta
  if (next < props.min || next > upperBound.value) {
    triggerVibration()
    return
  }
  changeCount(next)
}

function handlePointerDown(event: PointerEvent): void {
  // A second finger mid-scrub is ignored rather than jumping the count.
  if (event.button !== 0 || scrub)
    return
  // No preventDefault: the mousedown that follows focuses the spinbutton
  // (without a focus-visible ring), so the arrow keys work after a drag.
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  scrub = {
    id: event.pointerId,
    startX: event.clientX,
    startCount: count.value,
  }
  isScrubbing.value = true
}

function handlePointerMove(event: PointerEvent): void {
  const current = scrub
  if (!current || current.id !== event.pointerId)
    return
  const travel = event.clientX - current.startX
  const raw = current.startCount + travel / SCRUB_STEP_PX
  changeCount(Math.round(raw))

  // Past a bound the number keeps following the pointer, but with
  // exponentially growing resistance, so it never travels more than
  // RUBBER_BAND_PX however far you pull.
  let overshoot = 0
  if (raw < props.min)
    overshoot = (raw - props.min) * SCRUB_STEP_PX
  else if (raw > upperBound.value)
    overshoot = (raw - upperBound.value) * SCRUB_STEP_PX
  const stretch
    = Math.sign(overshoot)
      * RUBBER_BAND_PX
      * (1 - Math.exp(-Math.abs(overshoot) / (RUBBER_BAND_PX * 4)))
  stretchX.set(stretch)
}

function endScrub(event: PointerEvent): void {
  if (scrub?.id !== event.pointerId)
    return
  scrub = null
  isScrubbing.value = false
  if (prefersReducedMotion.value)
    stretchX.set(0)
  else
    animate(stretchX, 0, SNAP_BACK)
}

function handleKeyDown(event: KeyboardEvent): void {
  switch (event.key) {
    case 'ArrowUp':
    case 'ArrowRight':
      step(1)
      break
    case 'ArrowDown':
    case 'ArrowLeft':
      step(-1)
      break
    case 'PageUp':
      changeCount(count.value + 5)
      break
    case 'PageDown':
      changeCount(count.value - 5)
      break
    case 'Home':
      changeCount(props.min)
      break
    case 'End':
      changeCount(upperBound.value)
      break
    default:
      return
  }
  event.preventDefault()
}

const rollOffset = computed(() => direction.value * (prefersReducedMotion.value ? 0 : ROLL_DISTANCE))
const unit = computed(() => (count.value === 1 ? 'seat' : 'seats'))

const seats = computed<Seat[]>(() => Array.from({ length: count.value }, (_, index) => {
  const member = props.members.at(index)
  return member
    ? { ...member, isOpen: false }
    : {
        id: `open-seat-${index + 1}`,
        name: `Seat ${index + 1}`,
        isOpen: true,
      }
}))
const overflowCount = computed(() =>
  count.value > VISIBLE_AVATARS ? count.value - (VISIBLE_AVATARS - 1) : 0,
)
const visibleSeats = computed(() =>
  overflowCount.value ? seats.value.slice(0, VISIBLE_AVATARS - 1) : seats.value,
)

function formatPrice(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: props.currency,
    maximumFractionDigits: Number.isInteger(props.pricePerSeat) ? 0 : 2,
  }).format(amount)
}
</script>

<template>
  <div
    :class="cn(
      'flex w-full flex-col items-center justify-center',
      props.class,
    )"
  >
    <div class="w-full max-w-xs rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-[0_1px_4px_rgba(0,0,0,0.04)] dark:border-white/8 dark:bg-zinc-900">
      <span
        :id="labelId"
        class="block font-medium text-[13px] text-zinc-500 dark:text-zinc-400"
      >{{ label }}</span>

      <MotionConfig reduced-motion="user">
        <!--
          Decorative: the spinbutton below carries the value. Only the
          selected seats render, so the row stays centred; the others
          slide over (layout) as one enters or leaves.
        -->
        <div
          aria-hidden="true"
          class="mt-4 mb-6 flex h-10 items-center justify-center"
        >
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.div
              v-for="(seat, index) in visibleSeats"
              :key="seat.id"
              animate="visible"
              exit="hidden"
              initial="hidden"
              layout="position"
              :style="{
                marginLeft: index === 0 ? 0 : -AVATAR_OVERLAP,
                zIndex: VISIBLE_AVATARS - index,
              }"
              :title="seat.name"
              :transition="{ layout: { duration: 0.2, ease: EASE_OUT } }"
              :variants="animations.avatar"
            >
              <SeatAvatar :index="index" :seat="seat" />
            </motion.div>
            <motion.div
              v-if="overflowCount > 0"
              key="overflow"
              animate="visible"
              class="flex h-10 min-w-10 items-center justify-center rounded-full bg-zinc-100 px-2 font-medium text-[12px] text-zinc-600 ring-2 ring-white dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-900"
              exit="hidden"
              initial="hidden"
              layout="position"
              :style="{ marginLeft: -AVATAR_OVERLAP, zIndex: 0 }"
              :transition="{ layout: { duration: 0.2, ease: EASE_OUT } }"
              :variants="animations.avatar"
            >
              +<RollingText :offset="rollOffset" :text="String(overflowCount)" />
            </motion.div>
          </AnimatePresence>
        </div>

        <motion.div
          :animate="isVibrating ? 'shake' : 'idle'"
          class="flex items-center justify-center gap-4"
          initial="idle"
          :variants="animations.vibration"
        >
          <!--
            aria-disabled rather than disabled: focus stays on the button at
            the bound and the click still reaches the shake feedback.
          -->
          <button
            :aria-disabled="count <= min"
            aria-label="Remove a seat"
            :class="STEPPER_BUTTON_CLASS"
            type="button"
            @click="step(-1)"
          >
            <Minus aria-hidden="true" class="size-3.5" :stroke-width="2" />
          </button>

          <!--
            Scrub: drag sideways on the number, like a design tool's
            number field. Pointer capture keeps the drag alive outside.
          -->
          <motion.div
            :aria-labelledby="labelId"
            :aria-valuemax="upperBound"
            :aria-valuemin="min"
            :aria-valuenow="count"
            :aria-valuetext="`${count} ${unit}`"
            :class="cn(
              'flex min-w-20 touch-pan-y select-none flex-col items-center rounded-xl px-2 py-1 outline-hidden transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-zinc-50 focus-visible:ring-2 focus-visible:ring-zinc-400/40 dark:focus-visible:ring-zinc-500/40 dark:hover:bg-zinc-800/60 [@media(pointer:fine)]:cursor-ew-resize',
              isScrubbing && 'bg-zinc-100 dark:bg-zinc-800',
            )"
            role="spinbutton"
            :style="{ x: stretchX }"
            tabindex="0"
            @keydown="handleKeyDown"
            @lostpointercapture="endScrub"
            @pointercancel="endScrub"
            @pointerdown="handlePointerDown"
            @pointermove="handlePointerMove"
            @pointerup="endScrub"
          >
            <RollingText
              class="h-9 font-semibold text-3xl text-zinc-900 leading-9 dark:text-zinc-100"
              :offset="rollOffset"
              :text="String(count)"
            />
            <span class="text-[11px] text-zinc-600 dark:text-zinc-400">{{ unit }}</span>
          </motion.div>

          <button
            :aria-disabled="count >= upperBound"
            aria-label="Add a seat"
            :class="STEPPER_BUTTON_CLASS"
            type="button"
            @click="step(1)"
          >
            <Plus aria-hidden="true" class="size-3.5" :stroke-width="2" />
          </button>
        </motion.div>

        <p
          v-if="pricePerSeat !== undefined"
          class="mt-5 flex items-center justify-center gap-1.5 border-zinc-100 border-t pt-4 text-[13px] text-zinc-500 tabular-nums dark:border-white/6 dark:text-zinc-400"
        >
          <span>{{ formatPrice(pricePerSeat) }} / seat</span>
          <span
            aria-hidden="true"
            class="text-zinc-300 dark:text-zinc-600"
          >·</span>
          <span class="inline-flex items-center gap-1">
            <RollingText
              class="font-medium text-zinc-900 dark:text-zinc-100"
              :offset="rollOffset"
              :text="formatPrice(pricePerSeat * count)"
            />
            / month
          </span>
        </p>
      </MotionConfig>

      <!--
        Announces changes made with the buttons or the drag; the
        spinbutton itself only speaks while focused.
      -->
      <!-- eslint-disable-next-line vue-a11y/form-control-has-label -->
      <output aria-live="polite" class="sr-only">{{ count }} {{ unit }}{{ pricePerSeat === undefined ? '' : `, ${formatPrice(pricePerSeat * count)} per month` }}</output>
    </div>
  </div>
</template>
