<!--
  Notification Stack：叠放的通知，悬停或聚焦时展开，左右滑动或点 X 移除。
  移植自 Kokonut UI 的 notification-stack（https://kokonutui.com/docs/cards/notification-stack，MIT）。
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { StackNotification } from '.'
import { X } from '@lucide/vue'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_NOTIFICATIONS } from './defaults'

export interface NotificationStackProps {
  /** Initial notifications, newest first. The stack tracks dismissals itself. */
  notifications?: StackNotification[]
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<NotificationStackProps>(), {
  notifications: () => DEFAULT_NOTIFICATIONS,
})

const emit = defineEmits<{
  /** Called after a notification has been swiped or clicked away. */
  dismiss: [id: string]
}>()

defineSlots<{
  /** Icon of a notification, replacing its `icon` component. */
  icon?: (props: { item: StackNotification }) => unknown
}>()

interface Drag {
  pointerId: number
  startX: number
  startY: number
  /** Where the card already was when grabbed (mid snap-back). */
  originX: number
  dx: number
  axis: 'x' | 'y' | null
  samples: { t: number, x: number }[]
}

// Collapsed: how much of each card behind the front one peeks out.
const PEEK = 10
const VISIBLE_BEHIND = 2
const GAP = 8
// Used until a card has been measured, so server and client agree.
const FALLBACK_HEIGHT = 76

// A swipe dismisses when it travels this far, or when it is a quick flick
// (px per ms), whichever comes first. A flick shouldn't need to go far.
const DISMISS_DISTANCE = 100
const DISMISS_VELOCITY = 0.11
// Movement before we decide whether the gesture is a horizontal swipe or a
// vertical scroll.
const AXIS_LOCK = 6
// Snap-back spring (critically damped, so it never wobbles past rest but
// still carries the release momentum a little further before it turns).
const SPRING_STIFFNESS = 520
const SPRING_DAMPING = 2 * Math.sqrt(SPRING_STIFFNESS)
// Dismiss flight: a released card keeps its own speed (px/s), never slower
// than this, and picks up a little speed as it goes.
const FLIGHT_MIN_SPEED = 1400
const FLIGHT_ACCEL = 4200
// Velocity is read from the last stretch of the gesture, not the average.
const VELOCITY_WINDOW_MS = 80
const EXIT_MS = 200
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'

const opacityFor = (x: number) => Math.max(1 - Math.abs(x) / 240, 0.3)

/** Release velocity in px/ms from the most recent pointer samples. */
function releaseVelocity(samples: { t: number, x: number }[]) {
  const last = samples.at(-1)
  if (!last)
    return 0
  let first = last
  for (let i = samples.length - 1; i >= 0; i--) {
    const sample = samples[i]
    if (last.t - sample.t > VELOCITY_WINDOW_MS)
      break
    first = sample
  }
  const dt = last.t - first.t
  return dt > 0 ? (last.x - first.x) / dt : 0
}

/**
 * Which way a released card leaves, or 0 to spring back. A flick counts
 * only when it moves away from rest; flicking a dragged card back toward
 * the middle returns it.
 */
function dismissDirection(dx: number, velocity: number): 1 | -1 | 0 {
  const flick
    = Math.abs(velocity) > DISMISS_VELOCITY
      && Math.sign(velocity) === Math.sign(dx)
  if (Math.abs(dx) < DISMISS_DISTANCE && !flick)
    return 0
  return (dx === 0 ? velocity : dx) > 0 ? 1 : -1
}

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

const items = ref<StackNotification[]>([...props.notifications])
const heights = ref<Record<string, number>>({})
const hovered = ref(false)
const focused = ref(false)
const pinned = ref(false)
// Cards on their way out, with where each last sat so it slides out from there.
const leaving = ref<Record<string, number>>({})

const list = useTemplateRef<HTMLOListElement>('list')
const swipeRefs = new Map<string, HTMLElement>()
let drag: Drag | null = null
let suppressClick = false
const timers: number[] = []
// Live horizontal offset of each card, and its running animation frame.
const swipeX = new Map<string, number>()
const frames = new Map<string, number>()
// Cards already on their way out, so a repeated Delete or a double click
// can't dismiss (and report) the same card twice.
const dismissed = new Set<string>()
// Ends a gesture whose pointer was released off the card before it was
// captured (a vertical drag that left the card).
let stopListening: (() => void) | null = null
let observer: ResizeObserver | undefined

function setSwipeRef(id: string, node: unknown) {
  if (node)
    swipeRefs.set(id, node as HTMLElement)
  else
    swipeRefs.delete(id)
}

function measure(entries: { id?: string, height: number }[]) {
  let next = heights.value
  for (const { id, height } of entries) {
    if (id && height && next[id] !== height) {
      if (next === heights.value)
        next = { ...next }
      next[id] = height
    }
  }
  heights.value = next
}

// Measure each card once on mount, then only when it actually resizes
// (text rewrapping), instead of reading layout on every render. Cards are
// only ever removed, so the initial set is all there is to observe.
onMounted(() => {
  const el = list.value
  if (!el)
    return
  const cards = Array.from(el.children) as HTMLElement[]
  measure(cards.map(card => ({ id: card.dataset.id, height: card.offsetHeight })))
  observer = new ResizeObserver((entries) => {
    measure(entries.map(entry => ({
      id: (entry.target as HTMLElement).dataset.id,
      height: Math.round(entry.borderBoxSize[0]?.blockSize ?? 0),
    })))
  })
  for (const card of cards)
    observer.observe(card)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  for (const id of timers)
    window.clearTimeout(id)
  for (const frame of frames.values())
    cancelAnimationFrame(frame)
  stopListening?.()
})

const laidOut = computed(() => items.value.filter(item => !(item.id in leaving.value)))
const expanded = computed(() => (hovered.value || focused.value || pinned.value) && items.value.length > 1)
const heightOf = (id: string) => heights.value[id] ?? FALLBACK_HEIGHT

// Cards that are on their way out no longer take up room, so the rest
// close the gap while the leaving card slides away.
const frontHeight = computed(() => laidOut.value[0] ? heightOf(laidOut.value[0].id) : 0)
const stackHeight = computed(() => expanded.value
  ? laidOut.value.reduce((sum, item) => sum + heightOf(item.id), 0) + Math.max(laidOut.value.length - 1, 0) * GAP
  : frontHeight.value + Math.min(laidOut.value.length - 1, VISIBLE_BEHIND) * PEEK)

interface CardLayout {
  item: StackNotification
  depth: number
  hiddenBehind: boolean
  y: number
  scale: number
}

function restingLayout(): Record<string, { y: number, scale: number }> {
  const result: Record<string, { y: number, scale: number }> = {}
  let running = 0
  laidOut.value.forEach((item, depth) => {
    const scale = expanded.value ? 1 : 1 - depth * 0.05
    // Bottom-align the cards behind so a strip of each peeks out below
    // the front card, whatever their own heights.
    const y = expanded.value
      ? running
      : frontHeight.value + depth * PEEK - heightOf(item.id) * scale
    result[item.id] = { y, scale }
    running += heightOf(item.id) + GAP
  })
  return result
}

const cards = computed<CardLayout[]>(() => {
  const resting = restingLayout()
  return items.value.map((item) => {
    const index = laidOut.value.findIndex(card => card.id === item.id)
    const isLeaving = index === -1
    const depth = Math.max(index, 0)
    return {
      item,
      depth,
      hiddenBehind: !(expanded.value || depth <= VISIBLE_BEHIND),
      y: isLeaving ? (leaving.value[item.id] ?? 0) : resting[item.id].y,
      scale: isLeaving ? 1 : resting[item.id].scale,
    }
  })
})

function stopFrame(id: string) {
  const frame = frames.get(id)
  if (frame !== undefined) {
    cancelAnimationFrame(frame)
    frames.delete(id)
  }
}

function paint(id: string, x: number) {
  swipeX.set(id, x)
  const node = swipeRefs.get(id)
  if (node) {
    node.style.transition = 'none'
    node.style.transform = x === 0 ? '' : `translateX(${x}px)`
    node.style.opacity = x === 0 ? '' : `${opacityFor(x)}`
  }
}

/** Step a per-card simulation on rAF until it reports it is done. */
function run(id: string, step: (dt: number) => boolean, onDone?: () => void) {
  stopFrame(id)
  let last = performance.now()
  const tick = (now: number) => {
    // Clamp the step so a dropped frame or a background tab can't fling
    // the simulation.
    const dt = Math.min((now - last) / 1000, 1 / 30)
    last = now
    if (step(dt)) {
      frames.delete(id)
      onDone?.()
      return
    }
    frames.set(id, requestAnimationFrame(tick))
  }
  frames.set(id, requestAnimationFrame(tick))
}

/** Spring back to rest, starting with the speed the finger let go at. */
function snapBack(id: string, velocity: number) {
  let x = swipeX.get(id) ?? 0
  let v = velocity * 1000
  if (prefersReducedMotion()) {
    paint(id, 0)
    return
  }
  run(id, (dt) => {
    const force = -SPRING_STIFFNESS * x - SPRING_DAMPING * v
    v += force * dt
    x += v * dt
    if (Math.abs(x) < 0.5 && Math.abs(v) < 10) {
      paint(id, 0)
      return true
    }
    paint(id, x)
    return false
  })
}

function finishDismiss(id: string) {
  items.value = items.value.filter(item => item.id !== id)
  swipeX.delete(id)
  const { [id]: _removed, ...rest } = leaving.value
  leaving.value = rest
  emit('dismiss', id)
}

/**
 * Throw the card off the side. A swipe keeps the speed it was released
 * at (so a hard flick leaves faster than a slow drag past the threshold);
 * a button or keyboard dismiss starts from rest at the minimum speed.
 */
function dismiss(id: string, direction: 1 | -1, velocity = 0) {
  if (dismissed.has(id))
    return
  dismissed.add(id)
  const node = swipeRefs.get(id)
  const at = laidOut.value.findIndex(item => item.id === id)
  const sitting = cards.value.find(card => card.item.id === id)?.y ?? 0

  // Keyboard and button dismissals keep focus in the stack: it moves to
  // the next card (or the previous one, or the list once it is empty)
  // instead of dropping to the page when this card unmounts.
  if (node?.contains(document.activeElement)) {
    const next = laidOut.value[at + 1] ?? laidOut.value[at - 1]
    const target = next
      ? swipeRefs.get(next.id)?.querySelector('article')
      : list.value
    target?.focus()
  }
  leaving.value = { ...leaving.value, [id]: sitting }

  if (!node || prefersReducedMotion()) {
    stopFrame(id)
    if (node) {
      node.style.transition = `opacity ${EXIT_MS}ms ${EASE_OUT}`
      node.style.opacity = '0'
    }
    timers.push(window.setTimeout(finishDismiss, EXIT_MS, id))
    return
  }

  const distance = node.offsetWidth * 1.1
  let x = swipeX.get(id) ?? 0
  let speed = Math.max(Math.abs(velocity) * 1000, FLIGHT_MIN_SPEED)
  run(
    id,
    (dt) => {
      speed += FLIGHT_ACCEL * dt
      x += direction * speed * dt
      const done = Math.abs(x) >= distance
      paint(id, done ? direction * distance : x)
      node.style.opacity = `${Math.max(1 - Math.abs(x) / distance, 0)}`
      return done
    },
    () => finishDismiss(id),
  )
}

function handlePointerDown(event: PointerEvent, index: number, id: string) {
  // Only the front card can be swiped while the stack is collapsed, and a
  // second finger never takes over a drag that is already running.
  if (drag || id in leaving.value || (!expanded.value && index > 0))
    return
  suppressClick = false
  if (event.pointerType === 'mouse' && event.button !== 0)
    return
  if ((event.target as HTMLElement).closest('button'))
    return
  // Catch a card that is still springing back from the last swipe.
  stopFrame(id)
  const { pointerId } = event
  const release = (up: PointerEvent) => {
    if (up.pointerId !== pointerId)
      return
    stopListening?.()
    // The card's own handlers run first; this only clears a gesture that
    // ended off the card, which would otherwise block the next one.
    if (drag?.pointerId === pointerId) {
      drag = null
      if (swipeX.get(id))
        snapBack(id, 0)
    }
  }
  stopListening?.()
  window.addEventListener('pointerup', release)
  window.addEventListener('pointercancel', release)
  stopListening = () => {
    window.removeEventListener('pointerup', release)
    window.removeEventListener('pointercancel', release)
    stopListening = null
  }
  drag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    originX: swipeX.get(id) ?? 0,
    dx: 0,
    axis: null,
    samples: [],
  }
}

function handlePointerMove(event: PointerEvent, id: string) {
  const current = drag
  if (!current || current.pointerId !== event.pointerId)
    return
  const dx = event.clientX - current.startX
  const dy = event.clientY - current.startY

  if (current.axis === null) {
    if (Math.abs(dx) < AXIS_LOCK && Math.abs(dy) < AXIS_LOCK)
      return
    current.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    // Keep the swipe alive when the pointer leaves the card.
    if (current.axis === 'x')
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }
  if (current.axis !== 'x')
    return

  current.dx = current.originX + dx
  current.samples.push({ t: event.timeStamp, x: current.dx })
  if (current.samples.length > 12)
    current.samples.shift()
  // Written straight to the element: no re-render per pointer move.
  paint(id, current.dx)
}

function handlePointerUp(event: PointerEvent, id: string) {
  const current = drag
  if (!current || current.pointerId !== event.pointerId)
    return
  drag = null
  if (current.axis !== 'x') {
    // A tap or scroll that caught a card mid spring lets it finish.
    if (swipeX.get(id))
      snapBack(id, 0)
    return
  }
  suppressClick = true

  const velocity = releaseVelocity(current.samples)
  const direction = dismissDirection(current.dx, velocity)
  if (direction === 0) {
    snapBack(id, velocity)
    return
  }
  // Never carry speed that points back toward the stack into the flight.
  dismiss(id, direction, Math.sign(velocity) === direction ? velocity : 0)
}

function handleLostPointerCapture(event: PointerEvent, id: string) {
  // Touch starts with an implicit capture on the element under the finger;
  // moving it to this card fires a bubbling lostpointercapture that is not
  // the end of the swipe.
  if (event.target === event.currentTarget)
    handlePointerUp(event, id)
}

function handleCardKeyDown(event: KeyboardEvent, id: string) {
  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault()
    // A held key would clear the next card too, now that focus moves to it.
    if (event.repeat)
      return
    dismiss(id, 1)
  }
}

function handleCardClick() {
  if (suppressClick) {
    suppressClick = false
    return
  }
  if (!expanded.value)
    pinned.value = true
}

function handleBlur(event: FocusEvent) {
  if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node))
    focused.value = false
}

// Touch screens fire pointerenter on tap; only a real hover expands.
function handlePointerEnter(event: PointerEvent) {
  if (event.pointerType === 'mouse')
    hovered.value = true
}

function handlePointerLeave(event: PointerEvent) {
  if (event.pointerType === 'mouse')
    hovered.value = false
}
</script>

<template>
  <!-- hover and focus only widen the stack; every action has its own button. -->
  <div
    :class="cn('w-full max-w-sm', props.class)"
    @focusout="handleBlur"
    @focusin="focused = true"
    @pointerenter="handlePointerEnter"
    @pointerleave="handlePointerLeave"
  >
    <div class="mb-3 flex h-7 items-center justify-between px-1">
      <p class="font-medium text-sm text-zinc-900 dark:text-zinc-100">
        Notifications<span class="ml-2 text-zinc-500 tabular-nums dark:text-zinc-400">{{ laidOut.length }}</span>
      </p>
      <button
        v-if="laidOut.length > 1"
        :aria-expanded="expanded"
        class="rounded-md px-2 py-1 text-sm text-zinc-500 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        type="button"
        @click="pinned = !pinned"
      >
        {{ expanded ? 'Show less' : 'Show all' }}
      </button>
    </div>

    <!-- Focus lands on the list when the last card is dismissed from the keyboard. -->
    <ol
      ref="list"
      aria-label="Notifications"
      class="relative outline-none transition-[height] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
      :style="{ height: `${stackHeight}px` }"
      tabindex="-1"
    >
      <li
        v-for="card in cards"
        :key="card.item.id"
        class="absolute inset-x-0 top-0 origin-top transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity"
        :data-id="card.item.id"
        :style="{
          transform: `translateY(${card.y}px) scale(${card.scale})`,
          opacity: card.hiddenBehind ? 0 : 1,
          zIndex: items.length - card.depth,
          pointerEvents: card.hiddenBehind ? 'none' : undefined,
        }"
      >
        <div
          :ref="(node) => setSwipeRef(card.item.id, node)"
          class="touch-pan-y"
          @lostpointercapture="handleLostPointerCapture($event, card.item.id)"
          @pointercancel="handlePointerUp($event, card.item.id)"
          @pointerdown="handlePointerDown($event, card.depth, card.item.id)"
          @pointermove="handlePointerMove($event, card.item.id)"
          @pointerup="handlePointerUp($event, card.item.id)"
        >
          <!-- the card is focusable so Delete can dismiss it, and tapping it fans out the stack; both also have buttons. -->
          <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
          <article
            :aria-label="`${card.item.app}: ${card.item.title}. ${card.item.body}`"
            :class="cn(
              'group/card relative flex select-none gap-3 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm outline-none dark:border-zinc-800 dark:bg-zinc-900',
              'focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400',
              !expanded && card.depth === 0 && laidOut.length > 1 && 'cursor-pointer',
            )"
            :tabindex="card.hiddenBehind ? -1 : 0"
            @click="handleCardClick"
            @keydown="handleCardKeyDown($event, card.item.id)"
          >
            <div
              :class="cn(
                'flex min-w-0 flex-1 gap-3 transition-opacity duration-200',
                !expanded && card.depth > 0 && 'opacity-0',
              )"
            >
              <div class="shrink-0">
                <slot name="icon" :item="card.item">
                  <span :class="cn('flex size-8 items-center justify-center rounded-lg', card.item.iconClass)">
                    <component :is="card.item.icon" v-if="card.item.icon" class="size-4" />
                  </span>
                </slot>
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-baseline justify-between gap-2">
                  <p class="truncate font-medium text-sm text-zinc-900 dark:text-zinc-100">
                    {{ card.item.title }}
                  </p>
                  <span class="shrink-0 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                    {{ card.item.time }}
                  </span>
                </div>
                <p class="line-clamp-2 text-sm text-zinc-500 dark:text-zinc-400">
                  {{ card.item.body }}
                </p>
              </div>
            </div>
            <button
              :aria-label="`Dismiss ${card.item.title}`"
              :class="cn(
                'absolute -top-2 -left-2 flex size-6 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 opacity-0 transition-opacity duration-150 hover:text-zinc-900 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 group-hover/card:opacity-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100',
                !expanded && card.depth > 0 && 'hidden',
              )"
              :tabindex="card.hiddenBehind ? -1 : 0"
              type="button"
              @click.stop="dismiss(card.item.id, 1)"
            >
              <X class="size-3" />
            </button>
          </article>
        </div>
      </li>
    </ol>

    <p
      v-if="laidOut.length === 0"
      class="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400"
    >
      You're all caught up.
    </p>
  </div>
</template>
