<!--
  Tear Button: a confirm button you tear off like a ticket stub, hole by hole.
  Ported from Kokonut UI's tear-button (https://kokonutui.com/docs/buttons/tear-button, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Phase, TearTone } from './tear'
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { advance, BODY_WIDTH, bodyMask, clamp, createSim, EASE_OUT, FALL_DISTANCE, haptic, HEIGHT, STEP, stickSlip, STUB_WIDTH, stubMask, TEAR_ANGLE, TONES, tornEdge } from './tear'

export interface TearButtonProps {
  /** Paper colour. */
  tone?: TearTone
  /** Print a fresh stub this many ms after confirming. Off when 0. */
  resetAfter?: number
  /** Title shown on the ticket before it is torn. */
  label?: string
  /** Second line shown under the title before it is torn. */
  description?: string
  /** Text under the arrow on the stub. */
  stubLabel?: string
  /** Title shown once the stub has come away. */
  confirmedLabel?: string
  /** Second line shown once the stub has come away. */
  confirmedDescription?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<TearButtonProps>(), {
  tone: 'default',
  resetAfter: 2400,
  label: 'Delete workspace',
  description: 'Tear off the stub to confirm',
  stubLabel: 'Tear',
  confirmedLabel: 'Workspace deleted',
  confirmedDescription: 'Kept in trash for 30 days',
})

const emit = defineEmits<{
  /** Called once the stub comes away. */
  confirm: []
}>()

defineSlots<{
  /** Icon shown in the round chip until the stub is torn. Without this slot a trash can is shown; passing the slot empty (`<template #icon />`) shows no icon. */
  icon?: () => unknown
}>()

const phase = shallowRef<Phase>('idle')
const generation = shallowRef(0)
const rootRef = useTemplateRef<HTMLDivElement>('root')
const bodyRef = useTemplateRef<HTMLDivElement>('body')
const stubRef = useTemplateRef<HTMLButtonElement>('stub')
// Set when the stub tears away with focus on it, so focus can follow.
let hadFocus = false

const sim = createSim()

function hinge(): { x: number, y: number } {
  const rect = rootRef.value?.getBoundingClientRect()
  return rect
    ? { x: rect.left + BODY_WIDTH, y: rect.top + HEIGHT }
    : { x: 0, y: 0 }
}

function drawTear(): void {
  const s = sim
  const tip = clamp(s.angle / TEAR_ANGLE, 0, 1) * HEIGHT
  const stub = stubRef.value
  const body = bodyRef.value
  if (body)
    body.style.clipPath = tip > 0.5 ? tornEdge(tip, BODY_WIDTH, 1) : ''
  if (stub) {
    stub.style.clipPath = tip > 0.5 ? tornEdge(tip, STUB_WIDTH, -1) : ''
    stub.style.transform = `rotate(${s.angle.toFixed(2)}deg)`
  }
}

function drawFlight(): void {
  const s = sim
  const stub = stubRef.value
  if (!stub)
    return
  const fade = clamp(1 - (s.y - FALL_DISTANCE * 0.5) / (FALL_DISTANCE * 0.5), 0, 1)
  stub.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) rotate(${s.angle.toFixed(1)}deg)`
  stub.style.opacity = fade.toFixed(3)
}

function detach(): void {
  const s = sim
  s.held = false
  haptic(14)
  // The stub leaves with the swing it had, plus the hand's throw.
  const rad = (s.angle * Math.PI) / 180
  const tangential = ((s.speed * Math.PI) / 180) * HEIGHT
  s.x = 0
  s.y = 0
  s.vx = Math.cos(rad) * tangential + clamp(s.pvx, -900, 900) * 0.6 + 90
  s.vy = Math.sin(rad) * tangential + clamp(s.pvy, -900, 900) * 0.6 - 120
  s.spin = s.speed * 0.6 + 140
  s.flying = true
  if (stubRef.value) {
    stubRef.value.style.transition = 'none'
    hadFocus = document.activeElement === stubRef.value
  }
  phase.value = 'flying'
  emit('confirm')
}

function tick(now: number): void {
  const s = sim
  s.raf = 0
  const elapsed = s.last ? Math.min((now - s.last) / 1000, 0.05) : STEP
  s.last = now
  const { flying } = s
  const finished = advance(s, elapsed)
  if (flying) {
    drawFlight()
    if (finished) {
      s.last = 0
      phase.value = 'torn'
      return
    }
    s.raf = requestAnimationFrame(tick)
    return
  }
  drawTear()
  if (finished) {
    s.auto = 0
    detach()
    s.raf = requestAnimationFrame(tick)
    return
  }
  const resting = !(s.held || s.auto) && Math.abs(s.angle) < 0.02 && Math.abs(s.speed) < 0.05
  if (!resting) {
    s.raf = requestAnimationFrame(tick)
    return
  }
  s.angle = 0
  s.speed = 0
  s.last = 0
  drawTear()
  phase.value = 'idle'
}

function wake(): void {
  if (!sim.raf)
    sim.raf = requestAnimationFrame(tick)
}

let query: MediaQueryList | undefined
function onMotionChange(): void {
  sim.reduceMotion = query?.matches ?? false
}

onMounted(() => {
  query = window.matchMedia('(prefers-reduced-motion: reduce)')
  sim.reduceMotion = query.matches
  query.addEventListener('change', onMotionChange)
})

onBeforeUnmount(() => {
  query?.removeEventListener('change', onMotionChange)
  cancelAnimationFrame(sim.raf)
  sim.raf = 0
})

// A fresh stub, a little while after the last one came away.
watch([phase, () => props.resetAfter], ([current, resetAfter], _prev, onCleanup) => {
  if (current !== 'torn' || !resetAfter)
    return
  const id = window.setTimeout(() => {
    const s = sim
    s.angle = 0
    s.speed = 0
    s.target = 0
    s.hole = 0
    s.flying = false
    generation.value += 1
    phase.value = 'idle'
  }, resetAfter)
  onCleanup(() => window.clearTimeout(id))
})

// The torn stub unmounts, which would drop focus on <body>. Hold it on the
// ticket meanwhile and hand it to the fresh stub when one is printed.
watch(phase, (current) => {
  if (!hadFocus)
    return
  if (current === 'torn') {
    rootRef.value?.focus({ preventScroll: true })
  }
  else if (current === 'idle') {
    hadFocus = false
    stubRef.value?.focus({ preventScroll: true })
  }
}, { flush: 'post' })

// In reduced motion the stub doesn't fall: it fades where it tore.
watch(phase, (current, _prev, onCleanup) => {
  if (current !== 'flying' || !sim.reduceMotion)
    return
  const s = sim
  cancelAnimationFrame(s.raf)
  s.raf = 0
  s.last = 0
  const stub = stubRef.value
  if (stub) {
    stub.style.transition = `opacity 180ms ${EASE_OUT}`
    stub.style.opacity = '0'
  }
  const id = window.setTimeout(() => {
    phase.value = 'torn'
  }, 180)
  onCleanup(() => window.clearTimeout(id))
}, { flush: 'post' })

function handlePointerDown(event: PointerEvent): void {
  const s = sim
  if (phase.value === 'flying' || phase.value === 'torn')
    return
  if (event.pointerType === 'mouse' && event.button !== 0)
    return
  event.preventDefault()
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  const h = hinge()
  s.grabAngle = (Math.atan2(event.clientY - h.y, event.clientX - h.x) * 180) / Math.PI - s.angle
  s.held = true
  s.px = event.clientX
  s.py = event.clientY
  s.pt = event.timeStamp
  s.pvx = 0
  s.pvy = 0
  phase.value = 'tearing'
  wake()
}

function handlePointerMove(event: PointerEvent): void {
  const s = sim
  if (!s.held)
    return
  const dt = event.timeStamp - s.pt
  if (dt > 0) {
    s.pvx = s.pvx * 0.5 + ((event.clientX - s.px) / dt) * 500
    s.pvy = s.pvy * 0.5 + ((event.clientY - s.py) / dt) * 500
  }
  s.px = event.clientX
  s.py = event.clientY
  s.pt = event.timeStamp
  const h = hinge()
  const raw = (Math.atan2(event.clientY - h.y, event.clientX - h.x) * 180) / Math.PI - s.grabAngle
  // Pushing the stub back into the body only gives a little.
  const pull = raw < 0 ? raw * 0.15 : raw
  s.target
    = pull >= TEAR_ANGLE
      ? TEAR_ANGLE * 1.05
      : stickSlip(Math.max(pull, 0) / TEAR_ANGLE) * TEAR_ANGLE + Math.min(pull, 0)
  wake()
}

function handlePointerUp(): void {
  const s = sim
  if (!s.held)
    return
  s.held = false
  // Not torn through: the stub swings back and the perforation holds.
  s.target = 0
  wake()
}

function handleKeyDown(event: KeyboardEvent): void {
  if (event.key !== 'Enter' && event.key !== ' ')
    return
  event.preventDefault()
  const s = sim
  if (phase.value !== 'idle' || event.repeat)
    return
  // From the keyboard the stub tears itself, hole by hole.
  s.auto = 1
  s.target = 0
  phase.value = 'tearing'
  wake()
}

const done = computed(() => phase.value === 'flying' || phase.value === 'torn')
const colors = computed(() => TONES[props.tone])
const lines = computed(() => [
  { key: 'ask', on: !done.value, title: props.label, sub: props.description },
  { key: 'done', on: done.value, title: props.confirmedLabel, sub: props.confirmedDescription },
])
</script>

<template>
  <div
    ref="root"
    :class="cn('relative select-none outline-none', props.class)"
    :style="{ width: `${BODY_WIDTH + STUB_WIDTH}px`, height: `${HEIGHT}px` }"
    tabindex="-1"
  >
    <div
      ref="body"
      :class="cn('absolute inset-y-0 left-0 flex items-center gap-3 rounded-l-2xl px-4', colors.paper)"
      :style="{ width: `${BODY_WIDTH}px`, mask: bodyMask, WebkitMask: bodyMask }"
    >
      <span
        aria-hidden="true"
        :class="cn(
          'flex size-9 shrink-0 items-center justify-center rounded-full transition-colors duration-300 ease-out',
          done ? colors.chipDone : colors.chip,
        )"
      >
        <svg
          v-if="done"
          aria-hidden="true"
          class="size-4"
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          viewBox="0 0 24 24"
        >
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
        <slot v-else-if="$slots.icon" name="icon" />
        <svg
          v-else
          aria-hidden="true"
          class="size-4"
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          viewBox="0 0 24 24"
        >
          <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
        </svg>
      </span>
      <span class="relative grid min-w-0 flex-1">
        <span
          v-for="line in lines"
          :key="line.key"
          :aria-hidden="!line.on"
          :class="cn(
            'col-start-1 row-start-1 min-w-0 transition-[opacity,filter,translate] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity',
            line.on
              ? 'translate-y-0 opacity-100 blur-0'
              : 'pointer-events-none translate-y-1 opacity-0 blur-[3px]',
          )"
        >
          <span class="block truncate font-medium text-sm">
            {{ line.title }}
          </span>
          <span :class="cn('block truncate text-xs', colors.sub)">
            {{ line.sub }}
          </span>
        </span>
      </span>
    </div>

    <!--
      A new stub per tear (the key), so no inline style from the last one lingers.
      The notch mask clips anything drawn outside the stub, so the focus ring sits inside it.
    -->
    <button
      v-if="phase !== 'torn'"
      :key="generation"
      ref="stub"
      :aria-label="`${label}: ${description}`"
      :class="cn(
        'absolute inset-y-0 flex touch-none flex-col items-center justify-center gap-1 rounded-r-2xl outline-none',
        'focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-inset',
        colors.paper,
        colors.stub,
        'starting:-translate-x-3 starting:opacity-0 transition-[opacity,translate] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]',
        phase === 'tearing' ? 'cursor-grabbing' : 'cursor-grab',
      )"
      :style="{
        left: `${BODY_WIDTH}px`,
        width: `${STUB_WIDTH}px`,
        mask: stubMask,
        WebkitMask: stubMask,
        transformOrigin: '0 100%',
      }"
      type="button"
      @keydown="handleKeyDown"
      @lostpointercapture="handlePointerUp"
      @pointercancel="handlePointerUp"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
    >
      <!-- The perforation. -->
      <span
        aria-hidden="true"
        :class="cn('absolute inset-y-2.5 left-0 border-l-2 border-dotted', colors.perforation)"
      />
      <svg
        aria-hidden="true"
        class="size-4"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="2"
        viewBox="0 0 24 24"
      >
        <path d="M6 6c6 0 12 3 12 11M14 14l4 4 4-4" />
      </svg>
      <span class="font-medium text-xs">{{ stubLabel }}</span>
    </button>
    <span aria-live="polite" class="sr-only">
      {{ done ? confirmedLabel : '' }}
    </span>
  </div>
</template>
