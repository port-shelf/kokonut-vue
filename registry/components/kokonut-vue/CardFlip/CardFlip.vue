<!--
  Card Flip (Flick Card): a two-sided card you spin with a drag or a flick, with thickness, light and a floor shadow that follow the angle.
  Ported from Kokonut UI's card-flip (https://kokonutui.com/docs/cards/card-flip, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed, onBeforeUnmount, onMounted, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { cardTransform, createSim, DAMPING, DEG_PER_PX, DRAG_SLOP, FLICK_SPEED, INTERACTIVE, LIFT, MAX_HALF_TURNS, nearestFace, paintLight, PROJECTION, releaseVelocity, sideOf, SLICE_DEPTHS, STIFFNESS, SUBSTEP, THICKNESS, TILT } from './flick'
import TicketBack from './TicketBack.vue'
import TicketFront from './TicketFront.vue'

export interface CardFlipProps {
  /** Controlled side: true shows the back. */
  flipped?: boolean
  /** Starting side when uncontrolled. */
  defaultFlipped?: boolean
  /** "y" spins left and right like a coin, "x" tumbles top over bottom. */
  axis?: 'x' | 'y'
  /** Accessible name of the card. */
  label?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
  /** Classes for both faces, such as background, border and radius. */
  faceClassName?: string
}

const props = withDefaults(defineProps<CardFlipProps>(), {
  flipped: undefined,
  defaultFlipped: false,
  axis: 'y',
  label: 'Event ticket',
})

const emit = defineEmits<{
  /** Called when a drag, click or key turns the card to the other side. */
  'flippedChange': [flipped: boolean]
  /** Same value as `flippedChange`, for `v-model:flipped`. */
  'update:flipped': [flipped: boolean]
}>()

defineSlots<{
  /** Front face. Defaults to an event ticket. */
  front?: () => unknown
  /** Back face. Defaults to the ticket's entry code and seat. */
  back?: () => unknown
}>()

const internalFlipped = shallowRef(props.defaultFlipped)
const isFlipped = computed(() => props.flipped ?? internalFlipped.value)
// Which face is turned toward the viewer right now (changes at 90°).
const backVisible = shallowRef(isFlipped.value)
// Bumped when a controlled card asks to turn; see the watcher below.
const request = shallowRef(0)
const hintId = useId()

const rootRef = useTemplateRef<HTMLDivElement>('root')
const tiltRef = useTemplateRef<HTMLDivElement>('tilt')
const cardRef = useTemplateRef<HTMLDivElement>('card')
const shadowRef = useTemplateRef<HTMLDivElement>('shadow')
const frontBandRef = useTemplateRef<HTMLDivElement>('frontBand')
const backBandRef = useTemplateRef<HTMLDivElement>('backBand')
const frontShadeRef = useTemplateRef<HTMLDivElement>('frontShade')
const backShadeRef = useTemplateRef<HTMLDivElement>('backShade')

// Styles Vue writes once; the spring owns them after that. They are plain
// constants, so the same object comes back on every render and is not repatched.
const startAngle = isFlipped.value ? 180 : 0
const initial = {
  card: { transform: cardTransform(props.axis, startAngle, 0) },
  front: { transform: `translateZ(${THICKNESS / 2}px)` },
}

const sim = createSim(startAngle)

function render(): void {
  const s = sim
  const ax = props.axis
  const rad = (s.angle * Math.PI) / 180
  const sin = Math.sin(rad)
  const turn = Math.abs(sin)
  const facing = Math.abs(Math.cos(rad))

  if (cardRef.value)
    cardRef.value.style.transform = cardTransform(ax, s.angle, turn * LIFT)
  if (shadowRef.value) {
    const narrow = (0.16 + 0.84 * facing).toFixed(3)
    const soft = (1 - turn * 0.12).toFixed(3)
    shadowRef.value.style.transform
      = ax === 'y' ? `scale(${narrow}, ${soft})` : `scale(${soft}, ${narrow})`
    shadowRef.value.style.opacity = (1 - turn * 0.45).toFixed(3)
  }
  paintLight(
    ax,
    sin,
    [frontBandRef.value, backBandRef.value],
    [frontShadeRef.value, backShadeRef.value],
  )

  // Writing the same value to a ref does not trigger a render.
  backVisible.value = sideOf(s.angle)
}

function step(now: number): void {
  const s = sim
  const dt = Math.min(0.05, (now - s.last) / 1000)
  s.last = now
  const n = Math.max(1, Math.ceil(dt / SUBSTEP))
  const h = dt / n
  for (let i = 0; i < n; i++) {
    const force = -STIFFNESS * (s.angle - s.target) - DAMPING * s.velocity
    s.velocity += force * h
    s.angle += s.velocity * h
  }
  if (Math.abs(s.angle - s.target) < 0.05 && Math.abs(s.velocity) < 0.5) {
    // Settled: park on 0 or 180 so the numbers never grow, then sleep.
    s.target = sideOf(s.target) ? 180 : 0
    s.angle = s.target
    s.velocity = 0
    s.raf = 0
    render()
    return
  }
  render()
  s.raf = requestAnimationFrame(step)
}

function settle(): void {
  const s = sim
  if (s.reduceMotion) {
    // Reduced motion: no spin, land on the face at once.
    cancelAnimationFrame(s.raf)
    s.raf = 0
    s.target = sideOf(s.target) ? 180 : 0
    s.angle = s.target
    s.velocity = 0
    render()
    return
  }
  if (!s.raf) {
    s.last = performance.now()
    s.raf = requestAnimationFrame(step)
  }
}

// Point the spring at a face and report a side change.
function aim(target: number): void {
  sim.target = target
  const next = sideOf(target)
  if (next !== isFlipped.value) {
    if (props.flipped !== undefined)
      request.value += 1
    else
      internalFlipped.value = next
    emit('flippedChange', next)
    emit('update:flipped', next)
  }
  settle()
}

function flipBy(direction: number): void {
  aim(nearestFace(sim.target) + 180 * direction)
}

let query: MediaQueryList | undefined
function onMotionChange(): void {
  sim.reduceMotion = query?.matches ?? false
}

onMounted(() => {
  query = window.matchMedia('(prefers-reduced-motion: reduce)')
  sim.reduceMotion = query.matches
  query.addEventListener('change', onMotionChange)
  // Draws the spring-owned transforms for the starting axis.
  render()
})

onBeforeUnmount(() => {
  query?.removeEventListener('change', onMotionChange)
  cancelAnimationFrame(sim.raf)
  sim.raf = 0
})

// Controlled: follow the prop when it disagrees with where the card lands.
// `request` re-runs this after every turn the card asks for, so a parent
// that ignores `flippedChange` sends the card back to its side.
watch([() => props.flipped, request], ([flipped]) => {
  if (flipped === undefined)
    return
  const s = sim
  if (s.dragging || sideOf(s.target) === flipped)
    return
  // The nearest face on the asked-for side, so a refused turn swings back
  // the way it came.
  const face = nearestFace(s.angle)
  if (sideOf(face) === flipped)
    s.target = face
  else
    s.target = face + (s.angle < face ? -180 : 180)
  settle()
}, { flush: 'post' })

// A new axis redraws the spring-owned transforms in place.
watch(() => props.axis, render, { flush: 'post' })

function setTilt(x: number, y: number): void {
  if (tiltRef.value)
    tiltRef.value.style.transform = `rotateX(${(-y * TILT).toFixed(2)}deg) rotateY(${(x * TILT).toFixed(2)}deg)`
}

function onPointerDown(e: PointerEvent): void {
  const s = sim
  // One pointer at a time: a second finger does not steal the drag.
  if (
    s.pointerId !== null
    || e.button !== 0
    || (e.target as Element).closest(INTERACTIVE)
  ) {
    return
  }
  s.pointerId = e.pointerId
  s.startX = e.clientX
  s.startY = e.clientY
  s.startAngle = s.angle
  s.dragging = false
  s.samples = [{ t: e.timeStamp, a: s.angle }]
  const target = e.currentTarget as HTMLElement
  target.setPointerCapture(e.pointerId)
}

function onPointerLeave(): void {
  if (sim.pointerId === null)
    setTilt(0, 0)
}

function hoverTilt(e: PointerEvent): void {
  // The tilt follows the cursor: it's movement, so reduced motion skips it.
  if (
    e.pointerType !== 'mouse'
    || sim.reduceMotion
    || !rootRef.value
  ) {
    return
  }
  const r = rootRef.value.getBoundingClientRect()
  setTilt(
    ((e.clientX - r.left) / r.width) * 2 - 1,
    ((e.clientY - r.top) / r.height) * 2 - 1,
  )
}

function onPointerMove(e: PointerEvent): void {
  const s = sim
  if (s.pointerId !== e.pointerId) {
    hoverTilt(e)
    return
  }
  const dx = e.clientX - s.startX
  const dy = e.clientY - s.startY
  if (!s.dragging) {
    if (Math.hypot(dx, dy) < DRAG_SLOP)
      return
    s.dragging = true
    cancelAnimationFrame(s.raf)
    s.raf = 0
    s.velocity = 0
    setTilt(0, 0)
  }
  // One to one: the card stays under the finger.
  s.angle = s.startAngle + (props.axis === 'y' ? dx : -dy) * DEG_PER_PX
  s.samples.push({ t: e.timeStamp, a: s.angle })
  if (s.samples.length > 8)
    s.samples.shift()
  render()
}

function release(e: PointerEvent, cancelled: boolean): void {
  const s = sim
  if (s.pointerId !== e.pointerId)
    return
  s.pointerId = null
  if (!s.dragging) {
    if (!cancelled) {
      // A click pushes the half you pressed away from you.
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
      const pushed
        = props.axis === 'y'
          ? e.clientX > r.left + r.width / 2
          : e.clientY < r.top + r.height / 2
      flipBy(pushed ? 1 : -1)
    }
    return
  }
  s.dragging = false

  const velocity = cancelled ? 0 : releaseVelocity(s.samples, e.timeStamp)
  const from = nearestFace(s.startAngle)
  let target = nearestFace(s.angle + velocity * PROJECTION)
  if (Math.abs(velocity) > FLICK_SPEED && target === from)
    target = from + 180 * Math.sign(velocity)
  const limit = MAX_HALF_TURNS * 180
  target = Math.max(from - limit, Math.min(from + limit, target))
  s.velocity = velocity
  aim(target)
}

function onKeyDown(e: KeyboardEvent): void {
  if (e.target !== e.currentTarget)
    return
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    flipBy(1)
  }
}

const face = computed(() => cn(
  'absolute inset-0 overflow-hidden rounded-2xl [backface-visibility:hidden]',
  'border border-zinc-200 bg-white text-zinc-900',
  'dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50',
  props.faceClassName,
))
</script>

<template>
  <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
  <div
    ref="root"
    :aria-describedby="hintId"
    :aria-label="label"
    aria-roledescription="flip card"
    :class="cn(
      'group/flick relative aspect-[7/10] w-[260px] select-none rounded-2xl outline-hidden [perspective:1100px]',
      'focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-4 focus-visible:ring-offset-white dark:focus-visible:ring-offset-zinc-950',
      axis === 'y' ? 'touch-pan-y' : 'touch-pan-x',
      props.class,
    )"
    role="group"
    tabindex="0"
    @keydown="onKeyDown"
    @lostpointercapture="release($event, true)"
    @pointercancel="release($event, true)"
    @pointerdown="onPointerDown"
    @pointerleave="onPointerLeave"
    @pointermove="onPointerMove"
    @pointerup="release($event, false)"
  >
    <!-- Floor shadow: narrows and fades as the card turns edge-on. -->
    <div
      ref="shadow"
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-[8%] -bottom-7 h-6 rounded-[50%] bg-zinc-900/25 blur-md dark:bg-black/70"
    />

    <div
      ref="tilt"
      class="relative h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] [transform-style:preserve-3d] motion-reduce:transition-none"
    >
      <div
        ref="card"
        class="relative h-full w-full cursor-grab rounded-2xl [transform-style:preserve-3d] group-active/flick:cursor-grabbing"
        :style="initial.card"
      >
        <!-- The edge: thin slices stacked between the two faces. -->
        <div
          v-for="z in SLICE_DEPTHS"
          :key="z"
          aria-hidden="true"
          class="absolute inset-0 rounded-2xl bg-zinc-300 dark:bg-zinc-700"
          :style="{ transform: `translateZ(${z.toFixed(3)}px)` }"
        />

        <div
          :aria-hidden="backVisible || undefined"
          :class="face"
          :inert="backVisible"
          :style="initial.front"
        >
          <slot name="front">
            <TicketFront />
          </slot>
          <div
            aria-hidden="true"
            class="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div ref="frontShade" class="absolute inset-0 bg-black opacity-0" />
            <div ref="frontBand" class="h-[220%] w-1/3 shrink-0 bg-white opacity-0" />
          </div>
        </div>

        <div
          :aria-hidden="!backVisible || undefined"
          :class="face"
          :inert="!backVisible"
          :style="{
            transform: `${axis === 'y' ? 'rotateY' : 'rotateX'}(180deg) translateZ(${THICKNESS / 2}px)`,
          }"
        >
          <slot name="back">
            <TicketBack />
          </slot>
          <div
            aria-hidden="true"
            class="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div ref="backShade" class="absolute inset-0 bg-black opacity-0" />
            <div ref="backBand" class="h-[220%] w-1/3 shrink-0 bg-white opacity-0" />
          </div>
        </div>
      </div>
    </div>

    <span :id="hintId" class="sr-only">
      Showing the {{ isFlipped ? 'back' : 'front' }}. Press Enter or Space, or
      drag, to turn it over.
    </span>
  </div>
</template>
