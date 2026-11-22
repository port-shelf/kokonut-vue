<!--
  Receipt Printer: a receipt that prints line by line, then tears off and falls when you pull it.
  Ported from Kokonut UI's receipt-printer (https://kokonutui.com/docs/cards/receipt-printer, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Phase, ReceiptItem } from './printer'
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { damp, DAMPING, DEFAULT_ITEMS, FEED_RATE, GLIDE, GRAVITY, haptic, LINE, LINE_JITTER, LINE_PAUSE, MASK_RESTING, MASK_TORN, MAX_PULL, REST_EPSILON, SLOT_Y, STEP, TEAR_DRAG, TEAR_SPEED, turn } from './printer'
import Receipt from './Receipt.vue'

export interface ReceiptPrinterProps {
  merchant?: string
  order?: string
  date?: string
  items?: ReceiptItem[]
  /** Tax rate, 0.08 for 8%. */
  tax?: number
  currency?: string
  /** Print as soon as the printer scrolls into view. */
  autoPrint?: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<ReceiptPrinterProps>(), {
  merchant: 'Kokonut Coffee',
  order: '#4182',
  date: '14 Oct 2026 · 08:42',
  items: () => DEFAULT_ITEMS,
  tax: 0.08,
  currency: '$',
  autoPrint: true,
})

const emit = defineEmits<{
  /** Called when a receipt starts printing. */
  print: []
  /** Called when the receipt is torn off. */
  tear: []
}>()

const phase = shallowRef<Phase>('idle')
const torn = shallowRef(false)

const cardRef = useTemplateRef<HTMLDivElement>('card')
const paperRef = useTemplateRef<HTMLDivElement>('paper')
const printerRef = useTemplateRef<HTMLDivElement>('printer')
const printButtonRef = useTemplateRef<HTMLButtonElement>('printButton')
const tearButtonRef = useTemplateRef<HTMLButtonElement>('tearButton')
// Set when a keyboard press started the print or the tear, whose button
// then goes away: focus follows to the next control instead of the body.
let keyboardFocus = false

interface Sample { t: number, x: number, y: number }

const s = {
  phase: 'idle' as Phase,
  width: 0,
  height: 0,
  slotX: 0,
  // Centre of mass, now and one step ago (Verlet), and the sheet's angle.
  cx: 0,
  cy: 0,
  pcx: 0,
  pcy: 0,
  angle: 0,
  spin: 0,
  // The hinge: a world point the sheet hangs from, and where on the
  // sheet it is.
  hx: 0,
  hy: 0,
  hingeX: 0,
  hingeY: 0,
  // Printing: how much paper is still inside the printer.
  hidden: 0,
  feedTarget: 0,
  pause: 0,
  // Dragging.
  pointerId: -1,
  grabX: 0,
  grabY: 0,
  startX: 0,
  startY: 0,
  samples: [] as Sample[],
  raf: 0,
  last: 0,
  carry: 0,
  // Motion in the last fixed step. Kept across frames: on a display
  // faster than the step rate some frames run no step at all.
  busy: 0,
  visible: false,
  reduceMotion: false,
}

// Inside the printer until the first frame places it, so the server
// render does not flash a full receipt. Written once; the simulation owns
// `transform` afterwards.
const vInitialTransform = {
  mounted(el: HTMLElement): void {
    el.style.transform = 'translate3d(0,-100%,0)'
  },
  getSSRProps(): { style: { transform: string } } {
    return { style: { transform: 'translate3d(0,-100%,0)' } }
  },
}

function setPhaseBoth(next: Phase): void {
  s.phase = next
  // A new phase is in motion until its first step says otherwise.
  s.busy = 1
  phase.value = next
}

function draw(): void {
  const paper = paperRef.value
  if (!paper)
    return
  // Place the sheet so its centre of mass lands on (cx, cy), turned by
  // `angle` around its top-left corner.
  const [ox, oy] = turn(s.width / 2, s.height / 2, s.angle)
  const left = s.slotX - s.width / 2
  const tx = s.cx - ox - left
  const ty = s.cy - oy - SLOT_Y
  paper.style.transform = `translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0) rotate(${s.angle.toFixed(4)}rad)`
}

// The centre of mass for a sheet hanging from the hinge at `angle`.
function hangAt(angle: number): [number, number] {
  const [dx, dy] = turn(s.width / 2 - s.hingeX, s.height / 2 - s.hingeY, angle)
  return [s.hx + dx, s.hy + dy]
}

function placeAtSlot(pull: number): void {
  s.hingeX = s.width / 2
  s.hingeY = 0
  s.hx = s.slotX
  s.hy = SLOT_Y + pull
  const [cx, cy] = hangAt(0)
  s.cx = cx
  s.cy = cy
  s.pcx = cx
  s.pcy = cy
  s.angle = 0
}

// A thermal printer moves in short bursts: feed a line, stop, feed.
function stepPrinting(dt: number): number {
  if (s.pause > 0) {
    s.pause -= dt
  }
  else if (s.feedTarget > 0) {
    s.feedTarget = Math.max(0, s.feedTarget - LINE)
    s.pause = LINE_PAUSE + Math.random() * LINE_JITTER
  }
  s.hidden += (s.feedTarget - s.hidden) * Math.min(1, FEED_RATE * dt)
  if (Math.abs(s.hidden - s.feedTarget) < 0.05)
    s.hidden = s.feedTarget
  placeAtSlot(-s.hidden)
  const printer = printerRef.value
  if (printer) {
    // The housing buzzes while the motor runs.
    const buzz = s.pause > 0 ? 0 : Math.sin(performance.now() / 9) * 0.4
    printer.style.transform = `translate3d(${buzz.toFixed(2)}px,0,0)`
  }
  if (s.hidden === 0 && s.feedTarget === 0) {
    if (printer)
      printer.style.transform = ''
    setPhaseBoth('hanging')
    return 0
  }
  return 1
}

// Hanging from a hinge: the centre of mass swings on a fixed-length
// rod, and the sheet turns with it.
function stepPendulum(): number {
  const vx = (s.cx - s.pcx) * DAMPING
  const vy = (s.cy - s.pcy) * DAMPING
  s.pcx = s.cx
  s.pcy = s.cy
  s.cx += vx
  s.cy += vy + GRAVITY * STEP * STEP
  const rod = Math.hypot(s.width / 2 - s.hingeX, s.height / 2 - s.hingeY)
  const dx = s.cx - s.hx
  const dy = s.cy - s.hy
  const dist = Math.hypot(dx, dy) || 1
  s.cx = s.hx + (dx / dist) * rod
  s.cy = s.hy + (dy / dist) * rod
  const rest = Math.atan2(s.height / 2 - s.hingeY, s.width / 2 - s.hingeX)
  s.angle = Math.atan2(s.cy - s.hy, s.cx - s.hx) - rest
  return Math.abs(vx) + Math.abs(vy)
}

// Free fall: gravity, a little air, and a tilted sheet drifts sideways.
function stepFalling(): number {
  let vx = (s.cx - s.pcx) * DAMPING
  const vy = (s.cy - s.pcy) * DAMPING
  vx += Math.sin(s.angle) * Math.max(vy, 0) * GLIDE * STEP * 10
  s.pcx = s.cx
  s.pcy = s.cy
  s.cx += vx
  s.cy += vy + GRAVITY * STEP * STEP
  s.angle += s.spin * STEP
  s.spin *= 0.995
  // Off the bottom of the card: done.
  const card = cardRef.value
  const floor = (card?.clientHeight ?? 400) + Math.hypot(s.width, s.height) / 2
  return s.cy > floor ? 0 : 1
}

function stepPhysics(elapsed: number): number {
  s.carry += elapsed
  while (s.carry >= STEP) {
    s.carry -= STEP
    if (s.phase === 'falling')
      s.busy = stepFalling()
    else if (s.phase === 'hanging' || s.phase === 'held')
      s.busy = stepPendulum()
  }
  return s.busy
}

function tick(now: number): void {
  s.raf = 0
  const elapsed = s.last ? Math.min((now - s.last) / 1000, 0.05) : STEP
  s.last = now
  const busy = s.phase === 'printing' ? stepPrinting(elapsed) : stepPhysics(elapsed)
  draw()
  if (s.phase === 'falling' && busy === 0) {
    setPhaseBoth('idle')
    s.last = 0
    return
  }
  const keepGoing = s.phase === 'printing' || s.phase === 'falling' || s.pointerId >= 0 || busy > REST_EPSILON
  if (keepGoing && s.visible)
    s.raf = requestAnimationFrame(tick)
  else
    s.last = 0
}

function wake(): void {
  if (!s.raf && s.visible)
    s.raf = requestAnimationFrame(tick)
}

function measure(): void {
  const card = cardRef.value
  const paper = paperRef.value
  if (!(card && paper))
    return
  s.width = paper.offsetWidth
  s.height = paper.offsetHeight
  s.slotX = card.clientWidth / 2
}

function print(): void {
  measure()
  torn.value = false
  emit('print')
  if (s.reduceMotion) {
    placeAtSlot(0)
    draw()
    setPhaseBoth('hanging')
    return
  }
  s.hidden = s.height
  s.feedTarget = s.height
  s.pause = 0.25
  placeAtSlot(-s.hidden)
  draw()
  setPhaseBoth('printing')
  wake()
}

function tear(held: boolean): void {
  torn.value = true
  haptic(14)
  emit('tear')
  printerRef.value?.animate(
    [
      { transform: 'translate3d(0,1.5px,0)' },
      { transform: 'translate3d(0,0,0)' },
    ],
    { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
  )
  if (s.reduceMotion) {
    setPhaseBoth('idle')
    return
  }
  setPhaseBoth(held ? 'held' : 'falling')
  wake()
}

// Print once it scrolls into view; pause the loop when it's offscreen.
function setup(autoPrint: boolean): () => void {
  const card = cardRef.value
  if (!card)
    return () => {}
  s.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  measure()
  placeAtSlot(-s.height)
  draw()
  let printed = false
  let onScreen = false
  const update = (): void => {
    s.visible = onScreen && !document.hidden
    if (!s.visible) {
      cancelAnimationFrame(s.raf)
      s.raf = 0
      s.last = 0
      return
    }
    if (autoPrint && !printed) {
      printed = true
      print()
    }
    wake()
  }
  const intersection = new IntersectionObserver(
    ([entry]) => {
      onScreen = entry.isIntersecting
      update()
    },
    { threshold: 0.4 },
  )
  intersection.observe(card)
  document.addEventListener('visibilitychange', update)
  return () => {
    intersection.disconnect()
    document.removeEventListener('visibilitychange', update)
    cancelAnimationFrame(s.raf)
    s.raf = 0
  }
}

let cleanup: (() => void) | undefined
onMounted(() => {
  cleanup = setup(props.autoPrint)
})
watch(() => props.autoPrint, (autoPrint) => {
  cleanup?.()
  cleanup = setup(autoPrint)
}, { flush: 'post' })
onBeforeUnmount(() => {
  cleanup?.()
  cleanup = undefined
})

function localPoint(event: PointerEvent): { x: number, y: number } {
  const rect = cardRef.value?.getBoundingClientRect()
  return rect
    ? { x: event.clientX - rect.left, y: event.clientY - rect.top }
    : { x: 0, y: 0 }
}

// A world point to where it sits on the sheet.
function toSheet(x: number, y: number): [number, number] {
  const [ox, oy] = turn(s.width / 2, s.height / 2, s.angle)
  const cornerX = s.cx - ox
  const cornerY = s.cy - oy
  return turn(x - cornerX, y - cornerY, -s.angle)
}

function handlePointerDown(event: PointerEvent): void {
  if (s.phase !== 'hanging' || (event.pointerType === 'mouse' && event.button !== 0))
    return
  const { x, y } = localPoint(event)
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  s.pointerId = event.pointerId
  s.startX = x
  s.startY = y
  const [gx, gy] = toSheet(x, y)
  s.grabX = gx
  s.grabY = gy
  s.samples = [{ t: event.timeStamp, x, y }]
  wake()
}

// Still attached: the sheet turns about the slot so the grabbed point
// follows the hand sideways, and stretches a little downward.
function dragAttached(x: number, y: number): void {
  const pull = damp(Math.max(0, y - s.startY), MAX_PULL)
  s.hingeX = s.width / 2
  s.hingeY = 0
  s.hx = s.slotX
  s.hy = SLOT_Y + pull
  const reach = Math.max(s.grabY, 24)
  const angle = -Math.atan2(x - s.slotX - (s.grabX - s.width / 2), reach)
  const [cx, cy] = hangAt(angle * 0.7)
  s.pcx = s.cx
  s.pcy = s.cy
  s.cx = cx
  s.cy = cy
  s.angle = angle * 0.7
}

function handlePointerMove(event: PointerEvent): void {
  if (s.pointerId !== event.pointerId)
    return
  const { x, y } = localPoint(event)
  s.samples.push({ t: event.timeStamp, x, y })
  if (s.samples.length > 5)
    s.samples.shift()
  if (s.phase === 'hanging') {
    if (y - s.startY > TEAR_DRAG) {
      // It rips at the slot and stays in the hand, swinging from where
      // it was grabbed.
      s.hingeX = s.grabX
      s.hingeY = s.grabY
      s.hx = x
      s.hy = y
      tear(true)
    }
    else {
      dragAttached(x, y)
    }
  }
  else if (s.phase === 'held') {
    s.hx = x
    s.hy = y
  }
  wake()
}

function releaseVelocity(): { vx: number, vy: number } {
  const first = s.samples[0]
  const last = s.samples.at(-1) ?? first
  const dt = Math.max((last.t - first.t) / 1000, 0.016)
  return { vx: (last.x - first.x) / dt, vy: (last.y - first.y) / dt }
}

function handlePointerUp(event: PointerEvent): void {
  if (s.pointerId !== event.pointerId)
    return
  s.pointerId = -1
  const { vx, vy } = releaseVelocity()
  if (s.phase === 'held') {
    // Thrown: keep the hand's speed, and spin from the swing.
    const prevAngle = s.angle
    stepPendulum()
    s.spin = (s.angle - prevAngle) / STEP + vx * 0.002
    s.pcx = s.cx - vx * STEP * 0.6
    s.pcy = s.cy - vy * STEP * 0.6
    setPhaseBoth('falling')
  }
  else if (s.phase === 'hanging' && vy > TEAR_SPEED) {
    // A sharp yank tears it straight off.
    s.pcx = s.cx - vx * STEP * 0.5
    s.pcy = s.cy - vy * STEP * 0.5
    s.spin = vx * 0.004
    tear(false)
  }
  else if (s.phase === 'hanging') {
    // Let go: it springs back up to the slot and the swing plays out.
    s.hy = SLOT_Y
    s.pcx = s.cx
    s.pcy = s.cy
  }
  wake()
}

// Keyboard users land on the next control once the button they pressed
// has gone: the tear button after printing, Print again after the fall.
watch(phase, (value) => {
  if (!keyboardFocus)
    return
  if (value === 'hanging') {
    tearButtonRef.value?.focus({ preventScroll: true })
  }
  else if (value === 'idle') {
    keyboardFocus = false
    printButtonRef.value?.focus({ preventScroll: true })
  }
}, { flush: 'post' })

function handleTearKey(): void {
  if (s.phase === 'hanging') {
    keyboardFocus = true
    s.spin = 1.2
    s.pcy = s.cy - 3
    tear(false)
  }
}

function handlePrintClick(event: MouseEvent): void {
  // detail is 0 for a click from Enter or Space.
  keyboardFocus = event.detail === 0
  print()
}

function statusText(value: Phase): string {
  if (value === 'printing')
    return 'Printing…'
  if (value === 'hanging')
    return 'Pull down to tear'
  return 'Ready'
}
</script>

<template>
  <div
    ref="card"
    :class="cn(
      'relative h-[30rem] w-72 select-none overflow-hidden rounded-3xl border border-zinc-200 bg-zinc-50 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
      props.class,
    )"
  >
    <!-- The sheet, clipped at the slot until it's torn free. -->
    <div
      :class="cn('absolute inset-x-0 bottom-0', torn ? 'overflow-visible' : 'overflow-hidden')"
      :style="{ top: `${SLOT_Y}px` }"
    >
      <!-- eslint-disable vue-a11y/no-static-element-interactions -->
      <div
        ref="paper"
        v-initial-transform
        :aria-label="`Receipt from ${merchant}, order ${order}`"
        :class="cn(
          'absolute top-0 w-56 bg-white shadow-[0_1px_2px_rgb(0_0_0/0.06),0_8px_24px_-12px_rgb(0_0_0/0.25)] dark:bg-zinc-100',
          phase === 'hanging' && 'cursor-grab active:cursor-grabbing',
          phase === 'held' && 'cursor-grabbing',
          phase === 'idle' && torn && 'invisible',
        )"
        role="document"
        :style="{
          left: '50%',
          marginLeft: '-7rem',
          transformOrigin: '0 0',
          mask: torn ? MASK_TORN : MASK_RESTING,
          WebkitMask: torn ? MASK_TORN : MASK_RESTING,
          touchAction: 'none',
        }"
        @lostpointercapture="handlePointerUp"
        @pointercancel="handlePointerUp"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="handlePointerUp"
      >
        <!-- eslint-enable vue-a11y/no-static-element-interactions -->
        <!-- Perforation along the slot, where the sheet tears off. -->
        <span
          v-if="!torn"
          aria-hidden="true"
          class="absolute inset-x-1 top-1 border-zinc-300 border-t-2 border-dotted"
        />
        <Receipt
          :currency="currency"
          :date="date"
          :items="items"
          :merchant="merchant"
          :order="order"
          :tax="tax"
        />
      </div>
    </div>

    <!-- The printer housing, in front of the paper's top edge. -->
    <div
      ref="printer"
      class="absolute inset-x-0 top-0 h-16 border-zinc-200 border-b bg-white dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div class="flex items-center justify-between px-5 pt-4 text-xs">
        <span class="font-medium">{{ merchant }}</span>
        <span aria-live="polite" class="text-zinc-500 dark:text-zinc-400">{{ statusText(phase) }}</span>
      </div>
      <div class="absolute inset-x-8 bottom-2 h-1 rounded-full bg-zinc-900 dark:bg-black" />
    </div>

    <button
      v-if="phase === 'hanging'"
      ref="tearButton"
      class="sr-only focus:not-sr-only focus:absolute focus:right-4 focus:bottom-4 focus:rounded-full focus:bg-zinc-900 focus:px-3 focus:py-1.5 focus:text-white focus:text-xs dark:focus:bg-zinc-100 dark:focus:text-zinc-900"
      type="button"
      @click="handleTearKey"
    >
      Tear off receipt
    </button>

    <div
      :class="cn(
        'absolute inset-x-0 bottom-0 flex justify-center p-5 transition-opacity duration-200 ease-out',
        phase === 'idle' ? 'opacity-100' : 'pointer-events-none opacity-0',
      )"
    >
      <button
        ref="printButton"
        class="rounded-full bg-zinc-900 px-4 py-2 font-medium text-sm text-white outline-none transition-colors duration-150 ease-out hover:bg-zinc-700 focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-offset-2 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        :disabled="phase !== 'idle'"
        :tabindex="phase === 'idle' ? 0 : -1"
        type="button"
        @click="handlePrintClick"
      >
        {{ torn ? 'Print another' : 'Print receipt' }}
      </button>
    </div>
  </div>
</template>
