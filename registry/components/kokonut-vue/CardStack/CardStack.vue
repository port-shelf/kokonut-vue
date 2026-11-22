<!--
  Card Stack (Throw Deck): a pile of cards you throw off the top and that land back under the pile, with a details view that morphs out of the top card.
  Ported from Kokonut UI's card-stack (https://kokonutui.com/docs/cards/card-stack, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { DeckCard } from '.'
import type { Body, Drag, Pose } from './physics'
import { ChevronLeft, ChevronRight, X } from '@lucide/vue'
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_CARDS } from './defaults'
import { cardState, clearance, isSettled, lerpPose, makeBody, MAX_DRAG_ROTATION, poseTransform, releaseVelocity, slotPose, stepBody, TAP_SLOP, THROW_DISTANCE, THROW_VELOCITY, TOP_Z } from './physics'

export interface CardStackProps {
  /** The cards of the deck, first one on top. */
  cards?: DeckCard[]
  /** The one accent color, used by the artwork and the primary action. */
  accent?: string
  /** Label of the primary action in the details view. */
  actionLabel?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<CardStackProps>(), {
  cards: () => DEFAULT_CARDS,
  accent: '#f97316',
  actionLabel: 'Add to cart',
})

const emit = defineEmits<{
  /** Called with the card when the primary action of the details view is pressed. */
  action: [card: DeckCard]
  /** Called with the new top card after the deck cycles. */
  change: [card: DeckCard]
}>()

const EASE_OUT = [0.23, 1, 0.32, 1] as const
const LAYOUT_SPRING = { type: 'spring', duration: 0.45, bounce: 0 } as const
const NAV_BUTTON
  = 'flex size-8 shrink-0 items-center justify-center rounded-full border border-zinc-200 text-zinc-600 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 active:translate-y-px dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'

const count = computed(() => props.cards.length)
const order = shallowRef(props.cards.map((_, i) => i))
const openId = shallowRef<string | null>(null)
const reduceMotion = useReducedMotion()

// Imperative state, kept out of reactivity like upstream's refs.
let orderRef = order.value
let bodies: Body[] = props.cards.map((_, i) => makeBody(i))
const nodes: (HTMLButtonElement | null)[] = []
let drag: Drag | null = null
// 0–1: how close the current drag is to a throw. The card beneath rises
// to meet it.
let progress = 0
let raf = 0
let last = 0
let suppressClick = false
let focusTop = false
const closeButton = useTemplateRef<HTMLButtonElement>('closeButton')

// The cards' transform and z-index are written by the animation loop, so they
// are never bound with `:style` (a re-render would write the bound values back
// over the loop's). This directive gives them their first pose once, on the
// server as an inline style and on the client when the element is created.
interface InitialPose { index: number, count: number }
function initialPose(value: InitialPose): { transform: string, zIndex: number } {
  return {
    transform: poseTransform(slotPose(value.index)),
    zIndex: value.count - value.index,
  }
}
const vInitialPose = {
  mounted(el: HTMLElement, binding: { value: InitialPose }): void {
    Object.assign(el.style, initialPose(binding.value))
  },
  getSSRProps(binding: { value: InitialPose }): { style: { transform: string, zIndex: number } } {
    return { style: initialPose(binding.value) }
  },
}

function write(index: number, depth: number): void {
  const node = nodes[index]
  const body = bodies[index]
  if (!(node && body))
    return
  node.style.transform = poseTransform(body)
  node.style.zIndex = String(body.z ?? orderRef.length - depth)
  const state = cardState(body.phase)
  if (node.dataset.state !== state)
    node.dataset.state = state
}

function targetFor(body: Body, depth: number): Pose {
  if (body.phase === 'out')
    return body.out
  const pose = slotPose(depth)
  if (depth > 0 && progress > 0)
    return lerpPose(pose, slotPose(depth - 1), progress * 0.6)
  return pose
}

function advance(index: number, depth: number, dt: number): boolean {
  const body = bodies[index]
  if (!body)
    return false
  if (body.phase === 'drag') {
    write(index, depth)
    return true
  }
  const reduced = reduceMotion.value === true
  if (reduced && body.phase === 'out') {
    body.phase = 'rest'
    body.z = null
  }
  const target = targetFor(body, depth)
  if (reduced)
    Object.assign(body, target, { vx: 0, vy: 0, vr: 0, vs: 0 })
  else
    stepBody(body, target, dt)
  // Top of the arc: the card stops travelling outward, swaps to its new
  // layer while it is clear of the deck, and heads home.
  if (body.phase === 'out' && body.vx * body.dx + body.vy * body.dy <= 0) {
    body.phase = 'return'
    body.z = body.apexZ
  }
  const settled = isSettled(body, target)
  if (settled && body.phase !== 'out') {
    body.phase = 'rest'
    body.z = null
  }
  write(index, depth)
  return !settled
}

function tick(now: number): void {
  const dt = Math.min((now - last) / 1000, 1 / 30)
  last = now
  let active = false
  orderRef.forEach((index, depth) => {
    if (advance(index, depth, dt))
      active = true
  })
  raf = active ? requestAnimationFrame(tick) : 0
}

// The loop sleeps whenever every card has settled; anything that moves a
// card wakes it.
function kick(): void {
  if (raf)
    return
  last = performance.now()
  raf = requestAnimationFrame(tick)
}

onBeforeUnmount(() => cancelAnimationFrame(raf))

// A new set of cards (a different count) starts a fresh, squared-up pile.
watch(count, (next) => {
  if (orderRef.length === next)
    return
  const fresh = Array.from({ length: next }, (_, i) => i)
  bodies = fresh.map(i => makeBody(i))
  orderRef = fresh
  order.value = fresh
  openId.value = null
  kick()
})

function commitOrder(next: number[]): void {
  orderRef = next
  order.value = next
  const top = props.cards[next[0] ?? 0]
  if (top)
    emit('change', top)
  kick()
}

// Send the top card flying along (vx, vy) px/ms; it comes back under the
// pile. (fx, fy) is the direction to use when there is no real velocity.
function throwTop(vx: number, vy: number, fx: number, fy: number): void {
  const current = orderRef
  const index = current[0]
  if (index === undefined || current.length < 2)
    return
  const body = bodies[index]
  const node = nodes[index]
  if (!body)
    return
  const speed = Math.hypot(vx, vy)
  const rawX = speed > 0.05 ? vx : fx
  const rawY = speed > 0.05 ? vy : fy
  const norm = Math.hypot(rawX, rawY) || 1
  const ux = rawX / norm
  const uy = rawY / norm
  const w = node?.offsetWidth ?? 256
  const h = node?.offsetHeight ?? 320
  const distance = clearance(w, h, ux, uy) + Math.min(speed * 50, 90)
  // Keep some speed so a slow but far drag still leaves with intent.
  const launch = Math.max(speed, 0.9) * 1000
  body.phase = 'out'
  body.dx = ux
  body.dy = uy
  body.out = {
    x: ux * distance,
    y: uy * distance,
    r: Math.max(-40, Math.min(40, body.r + ux * 26)),
    s: 1,
  }
  body.vx = ux * launch
  body.vy = uy * launch
  body.vr += ux * launch * 0.05
  body.z = TOP_Z
  body.apexZ = null
  commitOrder([...current.slice(1), index])
}

// The bottom card slips out to the left, swaps on top at its apex and lands
// as the new top card.
function bringBack(): void {
  const current = orderRef
  const index = current.at(-1)
  if (index === undefined || current.length < 2)
    return
  const body = bodies[index]
  const node = nodes[index]
  if (!body)
    return
  const ux = -0.97
  const uy = -0.24
  const w = node?.offsetWidth ?? 256
  const h = node?.offsetHeight ?? 320
  const distance = clearance(w, h, ux, uy) + 20
  body.phase = 'out'
  body.dx = ux
  body.dy = uy
  body.out = { x: ux * distance, y: uy * distance, r: -16, s: 1 }
  body.vx = ux * 1100
  body.vy = uy * 1100
  body.z = 0
  body.apexZ = TOP_Z - 1
  commitOrder([index, ...current.slice(0, -1)])
}

function cycle(direction: 1 | -1): void {
  if (direction === 1)
    throwTop(1.3, -0.35, 1, 0)
  else
    bringBack()
}

// Keep keyboard focus on whichever card is now on top.
watch([order, openId], () => {
  if (!focusTop || openId.value)
    return
  focusTop = false
  const topCard = order.value[0]
  if (topCard !== undefined)
    nodes[topCard]?.focus({ preventScroll: true })
}, { flush: 'post' })

function closeDetails(): void {
  focusTop = true
  openId.value = null
}

watch(openId, (id, _previous, onCleanup) => {
  if (!id)
    return
  closeButton.value?.focus({ preventScroll: true })
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeDetails()
    }
  }
  window.addEventListener('keydown', onKey)
  onCleanup(() => window.removeEventListener('keydown', onKey))
}, { flush: 'post' })

function handlePointerDown(event: PointerEvent, index: number): void {
  suppressClick = false
  if (drag || orderRef[0] !== index)
    return
  if (event.pointerType === 'mouse' && event.button !== 0)
    return
  const body = bodies[index]
  if (!body)
    return
  const node = event.currentTarget as HTMLButtonElement
  const rect = node.getBoundingClientRect()
  node.setPointerCapture(event.pointerId)
  drag = {
    pointerId: event.pointerId,
    index,
    startX: event.clientX,
    startY: event.clientY,
    baseX: body.x,
    baseY: body.y,
    width: node.offsetWidth,
    lever: event.clientY - rect.top < rect.height / 2 ? 1 : -1,
    moved: false,
    samples: [{ t: event.timeStamp, x: event.clientX, y: event.clientY }],
  }
}

function handlePointerMove(event: PointerEvent): void {
  const current = drag
  if (!current || current.pointerId !== event.pointerId)
    return
  const dx = event.clientX - current.startX
  const dy = event.clientY - current.startY
  if (!current.moved) {
    if (Math.hypot(dx, dy) < TAP_SLOP)
      return
    // Axis lock for touch: a mostly vertical swipe is a page scroll, so
    // let go of the card and leave it to the browser (touch-pan-y).
    if (event.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) {
      drag = null
      const node = event.currentTarget as HTMLButtonElement
      if (node.hasPointerCapture(event.pointerId))
        node.releasePointerCapture(event.pointerId)
      return
    }
  }
  const body = bodies[current.index]
  if (!body)
    return
  current.moved = true
  current.samples.push({
    t: event.timeStamp,
    x: event.clientX,
    y: event.clientY,
  })
  if (current.samples.length > 24)
    current.samples.shift()
  body.phase = 'drag'
  body.x = current.baseX + dx
  body.y = current.baseY + dy
  body.s = 1
  // Pivot at the bottom edge: grabbing the top half swings the top out,
  // grabbing the bottom half swings it the other way.
  body.r
    = Math.max(-1, Math.min(1, body.x / current.width))
      * MAX_DRAG_ROTATION
      * current.lever
  body.vx = 0
  body.vy = 0
  body.vr = 0
  body.vs = 0
  progress = Math.min(
    Math.hypot(body.x, body.y) / (current.width * THROW_DISTANCE),
    1,
  )
  kick()
}

function handlePointerUp(event: PointerEvent, cancelled = false): void {
  const current = drag
  if (!current || current.pointerId !== event.pointerId)
    return
  drag = null
  progress = 0
  const body = bodies[current.index]
  if (!(body && current.moved)) {
    kick()
    return
  }
  if (cancelled) {
    // The browser took the gesture (or capture was lost): no throw, no
    // click, just spring home.
    body.phase = 'rest'
    kick()
    return
  }
  suppressClick = true
  const { vx, vy } = releaseVelocity(current.samples)
  const speed = Math.hypot(vx, vy)
  const distance = Math.hypot(body.x, body.y)
  // A flick back toward the deck is a change of mind, not a throw.
  const heading = distance > 0 ? (vx * body.x + vy * body.y) / distance : 0
  const fast = speed > THROW_VELOCITY && heading > -0.2
  const far = distance > current.width * THROW_DISTANCE && heading > -0.3
  if (fast || far) {
    throwTop(vx, vy, body.x / (distance || 1), body.y / (distance || 1))
    return
  }
  // Spring home, carrying the release velocity into the spring.
  body.phase = 'rest'
  body.vx = vx * 1000
  body.vy = vy * 1000
  body.vr = ((vx * 1000) / current.width) * MAX_DRAG_ROTATION * current.lever
  kick()
}

function handleKeyDown(event: KeyboardEvent): void {
  // A drag that ended without its click must not swallow Enter or Space.
  suppressClick = false
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    event.preventDefault()
    focusTop = true
    cycle(1)
  }
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    event.preventDefault()
    focusTop = true
    cycle(-1)
  }
}

function handleClick(card: DeckCard, index: number): void {
  if (suppressClick) {
    suppressClick = false
    return
  }
  if (orderRef[0] === index)
    openId.value = card.id
}

const topIndex = computed(() => order.value[0] ?? 0)
const top = computed(() => props.cards[topIndex.value])
const open = computed(() => openId.value ? props.cards.find(card => card.id === openId.value) : undefined)
const pad = (value: number): string => String(value).padStart(2, '0')
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      v-bind="$attrs"
      :class="cn(
        'relative mx-auto flex min-h-[32rem] w-full max-w-md flex-col items-center justify-center py-8',
        props.class,
      )"
      :style="{ '--deck-accent': accent }"
    >
      <!-- The details view is modal: nothing behind it takes focus. -->
      <section
        aria-label="Card deck. Drag a card away or use the arrow keys to cycle."
        class="relative aspect-[4/5] w-[min(16rem,calc(100%-5rem))]"
        :inert="Boolean(open)"
      >
        <button
          v-for="(card, index) in cards"
          :key="card.id"
          :ref="(node) => { nodes[index] = node as HTMLButtonElement | null }"
          v-initial-pose="{ index, count }"
          :aria-label="`${card.title} ${card.subtitle}${card.price ? ` ${card.price}` : ''}. Open details`"
          :class="cn(
            'group/deck-card absolute inset-0 origin-bottom touch-pan-y select-none rounded-2xl text-left outline-none will-change-transform',
            'shadow-[0_1px_2px_rgb(0_0_0/0.05),0_4px_12px_-4px_rgb(0_0_0/0.12)] transition-shadow duration-200 ease-out dark:shadow-[0_1px_2px_rgb(0_0_0/0.4),0_6px_16px_-6px_rgb(0_0_0/0.7)]',
            'data-[state=drag]:shadow-[0_2px_4px_rgb(0_0_0/0.05),0_28px_48px_-16px_rgb(0_0_0/0.3)] data-[state=fly]:shadow-[0_2px_4px_rgb(0_0_0/0.05),0_28px_48px_-16px_rgb(0_0_0/0.3)]',
            'focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-4 focus-visible:ring-offset-white dark:focus-visible:ring-offset-zinc-950',
            order[0] === index && 'cursor-grab data-[state=drag]:cursor-grabbing',
            openId === card.id && 'shadow-none dark:shadow-none',
          )"
          data-state="rest"
          :inert="order[0] !== index"
          :tabindex="order[0] === index ? 0 : -1"
          type="button"
          @click="handleClick(card, index)"
          @keydown="handleKeyDown"
          @lostpointercapture="handlePointerUp($event, true)"
          @pointercancel="handlePointerUp($event, true)"
          @pointerdown="handlePointerDown($event, index)"
          @pointermove="handlePointerMove"
          @pointerup="handlePointerUp($event)"
        >
          <motion.span
            v-if="openId !== card.id"
            class="flex h-full flex-col rounded-2xl border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-900"
            :layout-dependency="openId"
            :layout-id="`deck-${card.id}`"
            :transition="LAYOUT_SPRING"
          >
            <motion.span
              class="relative block min-h-0 flex-1 overflow-hidden rounded-xl"
              :layout-dependency="openId"
              :layout-id="`deck-art-${card.id}`"
              :transition="LAYOUT_SPRING"
            >
              <component :is="card.art" />
            </motion.span>
            <span class="flex items-end justify-between gap-3 px-1.5 pt-2.5 pb-1">
              <span class="min-w-0">
                <span class="block truncate font-medium text-sm text-zinc-900 dark:text-zinc-100">{{ `${card.title} ` }}</span>
                <span class="block truncate text-xs text-zinc-500 dark:text-zinc-400">{{ `${card.subtitle} ` }}</span>
              </span>
              <span v-if="card.price" class="shrink-0 text-sm text-zinc-900 tabular-nums dark:text-zinc-100">{{ card.price }}</span>
            </span>
          </motion.span>
        </button>
      </section>

      <div
        class="mt-8 flex w-[min(16rem,calc(100%-5rem))] items-center justify-between gap-2"
        :inert="Boolean(open)"
      >
        <button
          aria-label="Previous card"
          :class="NAV_BUTTON"
          type="button"
          @click="cycle(-1)"
        >
          <ChevronLeft class="size-4" />
        </button>
        <p
          aria-live="polite"
          class="min-w-0 truncate text-center text-xs text-zinc-500 tabular-nums dark:text-zinc-400"
        >
          <span class="text-zinc-900 dark:text-zinc-100">{{ pad(topIndex + 1) }}</span>{{ ` / ${pad(count)}` }}<span class="sr-only">{{ `: ${top?.title ?? ''}` }}</span>
        </p>
        <button
          aria-label="Next card"
          :class="NAV_BUTTON"
          type="button"
          @click="cycle(1)"
        >
          <ChevronRight class="size-4" />
        </button>
      </div>

      <AnimatePresence>
        <motion.div
          v-if="open"
          key="details"
          :animate="{ opacity: 1 }"
          class="absolute inset-0 z-[2000] flex items-center justify-center bg-white/85 p-3 dark:bg-zinc-950/85"
          :exit="{ opacity: 0 }"
          :initial="{ opacity: 0 }"
          :transition="{ duration: 0.2, ease: EASE_OUT }"
          @click="(event: MouseEvent) => { if (event.target === event.currentTarget) closeDetails() }"
        >
          <motion.div
            :aria-label="open.title"
            aria-modal="true"
            class="relative flex max-h-full w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white p-2 shadow-[0_24px_48px_-12px_rgb(0_0_0/0.25)] dark:border-zinc-800 dark:bg-zinc-900"
            :layout-dependency="openId"
            :layout-id="`deck-${open.id}`"
            role="dialog"
            :transition="LAYOUT_SPRING"
          >
            <motion.div
              class="relative aspect-[2/1] w-full shrink-0 overflow-hidden rounded-xl"
              :layout-dependency="openId"
              :layout-id="`deck-art-${open.id}`"
              :transition="LAYOUT_SPRING"
            >
              <component :is="open.art" />
            </motion.div>
            <motion.div
              :animate="{ opacity: 1, y: 0 }"
              class="min-h-0 overflow-y-auto px-2 pt-3 pb-1"
              :exit="{ opacity: 0, transition: { duration: 0.1 } }"
              :initial="{ opacity: 0, y: 6 }"
              :transition="{ duration: 0.25, delay: 0.08, ease: EASE_OUT }"
            >
              <div class="flex items-baseline justify-between gap-3">
                <h3 class="font-medium text-base text-zinc-900 dark:text-zinc-100">
                  {{ open.title }}
                </h3>
                <span v-if="open.price" class="text-sm text-zinc-900 tabular-nums dark:text-zinc-100">{{ open.price }}</span>
              </div>
              <p class="text-xs text-zinc-500 dark:text-zinc-400">
                {{ open.subtitle }}
              </p>
              <p class="mt-2 text-sm text-zinc-600 leading-relaxed dark:text-zinc-300">
                {{ open.description }}
              </p>
              <dl class="mt-3 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-zinc-200 bg-zinc-200 dark:border-zinc-800 dark:bg-zinc-800">
                <div
                  v-for="spec in open.specs"
                  :key="spec.label"
                  class="min-w-0 bg-white px-2.5 py-2 dark:bg-zinc-900"
                >
                  <dt class="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {{ spec.label }}
                  </dt>
                  <dd class="truncate text-xs text-zinc-900 dark:text-zinc-100">
                    {{ spec.value }}
                  </dd>
                </div>
              </dl>
              <button
                class="mt-3 h-9 w-full rounded-lg bg-[var(--deck-accent)] font-medium text-sm text-white transition-[filter] duration-150 ease-out hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-2 active:brightness-95 dark:focus-visible:ring-offset-zinc-900"
                type="button"
                @click="emit('action', open)"
              >
                {{ actionLabel }}
              </button>
            </motion.div>
            <button
              ref="closeButton"
              aria-label="Close details"
              class="absolute top-4 right-4 flex size-7 items-center justify-center rounded-full bg-white text-zinc-600 transition-colors duration-150 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
              type="button"
              @click="closeDetails"
            >
              <X class="size-3.5" />
            </button>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </div>
  </MotionConfig>
</template>
