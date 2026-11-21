<!--
  Widget Grid (bento-grid): dashboard widgets you lift, drag and resize on a 6-column grid, with spring physics and full keyboard support.
  Ported from Kokonut UI's bento-grid (https://kokonutui.com/docs/cards/bento-grid, MIT).
-->
<script setup lang="ts">
import type { ComponentPublicInstance, HTMLAttributes } from 'vue'
import type { WidgetGridItem, WidgetLayoutItem } from '.'
import type { DragState, PressState, Rect } from './layout'
import { computed, onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEMO_WIDGETS } from './defaults'
import { GridEngine } from './engine'
import {
  clampSpan,
  COLUMNS,
  contains,
  GAP,
  LONG_PRESS_MS,
  MIN_SPAN,
  moveItem,
  NARROW_BELOW,
  NARROW_COLUMNS,
  narrowSpan,
  normalizeLayout,
  PRESS_SLOP,
  SIZE_LABEL,
  sizeForSpan,
} from './layout'
import WidgetCell from './WidgetCell.vue'

export interface BentoGridProps {
  items?: WidgetGridItem[]
  /** Controlled order and spans. */
  layout?: WidgetLayoutItem[]
  /** Uncontrolled starting order and spans. */
  defaultLayout?: WidgetLayoutItem[]
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
  /** Height of one row in pixels. */
  rowHeight?: number
}

const props = withDefaults(defineProps<BentoGridProps>(), {
  items: () => DEMO_WIDGETS,
  layout: undefined,
  defaultLayout: undefined,
  rowHeight: 176,
})

const emit = defineEmits<{
  /** Called on every reorder or resize, including live moves while dragging. */
  'layoutChange': [layout: WidgetLayoutItem[]]
  /** Same as `layoutChange`, so `v-model:layout` works. */
  'update:layout': [layout: WidgetLayoutItem[]]
}>()

const instructionsId = useId()
const innerLayout = ref<WidgetLayoutItem[]>(
  normalizeLayout(props.defaultLayout ?? [], props.items),
)
const current = computed(() =>
  normalizeLayout(props.layout ?? innerLayout.value, props.items),
)
const layoutKey = computed(() => current.value.map(c => `${c.id}:${c.span}`).join('|'))
const itemsById = computed(
  () => new Map(props.items.map(item => [item.id, item])),
)
const cells = computed(() =>
  current.value.flatMap((entry) => {
    const item = itemsById.value.get(entry.id)
    return item ? [{ entry, item }] : []
  }),
)

const narrow = ref(false)
const liftedId = ref<string | null>(null)
const resizingId = ref<string | null>(null)
// Last cell hovered or keyboard-focused; it stays lit while others dim.
const pointedId = ref<string | null>(null)
const message = ref('')

const wrapRef = useTemplateRef<HTMLDivElement>('wrap')
const gridRef = useTemplateRef<HTMLDivElement>('grid')
const engine = new GridEngine()
let rects = new Map<string, Rect>()
const grips = new Map<string, HTMLButtonElement>()
let pendingFlip: { prev: Map<string, Rect>, movedId: string } | null = null
let drag: DragState | null = null
let press: PressState | null = null
let resizeId: string | null = null
let resizeStart: { x: number, span: number } | null = null
let reordering = false
let narrowNow = false
let layoutNow = current.value
// Re-synced whenever the layout changes (React assigns it on every render).
watch(current, (value) => {
  layoutNow = value
})

function titleOf(id: string): string {
  return itemsById.value.get(id)?.title ?? id
}

function announce(text: string): void {
  // A trailing space makes a repeated message read again.
  message.value = message.value === text ? `${text} ` : text
}

function positionText(id: string): string {
  const index = layoutNow.findIndex(c => c.id === id)
  return `position ${index + 1} of ${layoutNow.length}`
}

function commit(next: WidgetLayoutItem[], movedId: string): void {
  pendingFlip = { prev: new Map(rects), movedId }
  layoutNow = next
  if (props.layout === undefined) {
    innerLayout.value = next
  }
  emit('layoutChange', next)
  emit('update:layout', next)
}

/* ------------------------------ measuring ------------------------------ */

// offset* ignore transforms, so these are the cells' resting slots.
function measure(): Map<string, Rect> {
  const next = new Map<string, Rect>()
  for (const [id, el] of engine.els) {
    next.set(id, {
      x: el.offsetLeft,
      y: el.offsetTop,
      w: el.offsetWidth,
      h: el.offsetHeight,
    })
  }
  rects = next
  return next
}

function toGrid(clientX: number, clientY: number): { x: number, y: number } {
  const box = gridRef.value?.getBoundingClientRect()
  return { x: clientX - (box?.left ?? 0), y: clientY - (box?.top ?? 0) }
}

/** Keeps a pointer-held cell under the pointer, even after its slot moved. */
function placeDragged(): void {
  const rect = drag ? rects.get(drag.id) : undefined
  if (!(drag && rect) || drag.mode !== 'pointer') {
    return
  }
  const p = toGrid(drag.lastX, drag.lastY)
  const b = engine.body(drag.id)
  b.ox = p.x - drag.grabX - rect.x
  b.oy = p.y - drag.grabY - rect.y
  engine.write(drag.id, b)
  engine.kick()
}

/** FLIP: start every moved cell where it was drawn, then spring it home. */
function flip(prev: Map<string, Rect>, next: Map<string, Rect>, movedId: string): void {
  const origin = next.get(movedId)
  const cx = origin ? origin.x + origin.w / 2 : 0
  const cy = origin ? origin.y + origin.h / 2 : 0
  const pinnedId = drag?.mode === 'pointer' ? drag.id : null
  for (const [id, n] of next) {
    const p = prev.get(id)
    if (!p || id === pinnedId) {
      continue
    }
    const b = engine.body(id)
    const moved
      = Math.abs(p.x - n.x) > 0.5 || Math.abs(p.y - n.y) > 0.5 || p.w !== n.w
    b.ox += p.x - n.x
    b.oy += p.y - n.y
    b.sx = (p.w * b.sx) / n.w
    b.sy = (p.h * b.sy) / n.h
    if (moved && id !== movedId) {
      // Nearer neighbours leave first, so the shuffle ripples outward.
      const dist = Math.hypot(n.x + n.w / 2 - cx, n.y + n.h / 2 - cy)
      b.hold = Math.min(0.1, dist * 0.000_16)
    }
    engine.write(id, b)
  }
  engine.kick()
}

// After every layout change: measure, FLIP neighbours, re-seat the held cell.
function afterLayout(): void {
  const next = measure()
  const pending = pendingFlip
  pendingFlip = null
  if (pending) {
    flip(pending.prev, next, pending.movedId)
  }
  placeDragged()
  if (drag?.mode === 'keyboard') {
    // The focused node can be moved when the list reorders; keep focus on it.
    const grip = grips.get(drag.id)
    if (grip && document.activeElement !== grip) {
      grip.focus({ preventScroll: true })
    }
  }
  reordering = false
}
watch([layoutKey, narrow], afterLayout, { flush: 'post' })

/* ------------------------------ pointer drag ---------------------------- */

function hitTest(x: number, y: number): void {
  if (!drag) {
    return
  }
  // Ignore the cell just swapped with until the pointer leaves it, so
  // cells of different widths don't flip back and forth.
  if (drag.skipId) {
    const skipRect = rects.get(drag.skipId)
    if (skipRect && contains(skipRect, x, y)) {
      return
    }
    drag.skipId = null
  }
  const list = layoutNow
  const dragId = drag.id
  const from = list.findIndex(c => c.id === dragId)
  const to = list.findIndex((c) => {
    const rect = rects.get(c.id)
    return c.id !== dragId && rect !== undefined && contains(rect, x, y)
  })
  if (to < 0) {
    return
  }
  drag.skipId = list[to].id
  commit(moveItem(list, from, to), dragId)
  announce(`${titleOf(dragId)} moved to position ${to + 1} of ${list.length}.`)
}

function onDragMove(e: PointerEvent): void {
  if (!drag || drag.mode !== 'pointer' || e.pointerId !== drag.pointerId) {
    return
  }
  const now = performance.now()
  const dt = Math.max(1, now - drag.lastT)
  const b = engine.body(drag.id)
  b.pvx += ((e.clientX - drag.lastX) / dt - b.pvx) * 0.35
  b.pvy += ((e.clientY - drag.lastY) / dt - b.pvy) * 0.35
  drag.lastX = e.clientX
  drag.lastY = e.clientY
  drag.lastT = now
  placeDragged()
  const p = toGrid(e.clientX, e.clientY)
  hitTest(p.x, p.y)
}

function onDragUp(e: PointerEvent): void {
  if (e.pointerId === drag?.pointerId) {
    endDrag(false)
  }
}

function onDragKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.preventDefault()
    endDrag(true)
  }
}

function removeDragListeners(): void {
  window.removeEventListener('pointermove', onDragMove)
  window.removeEventListener('pointerup', onDragUp)
  window.removeEventListener('pointercancel', onDragUp)
  window.removeEventListener('keydown', onDragKey)
}

function endDrag(cancel: boolean): void {
  const ended = drag
  if (!ended) {
    return
  }
  removeDragListeners()
  const b = engine.body(ended.id)
  if (ended.mode === 'pointer') {
    // Carry some of the throw into the settle spring.
    b.vx = b.pvx * 400
    b.vy = b.pvy * 400
  }
  b.pinned = false
  b.liftTarget = 0
  drag = null
  if (cancel) {
    commit(ended.snapshot, ended.id)
  }
  engine.kick()
  liftedId.value = null
  const title = titleOf(ended.id)
  if (cancel) {
    const index = ended.snapshot.findIndex(c => c.id === ended.id)
    announce(
      `Move cancelled. ${title} returned to position ${index + 1} of ${ended.snapshot.length}.`,
    )
  }
  else {
    announce(`${title} dropped at ${positionText(ended.id)}.`)
  }
}

function liftPointer(id: string, pointerId: number, clientX: number, clientY: number): void {
  const rect = rects.get(id)
  if (!rect || drag) {
    return
  }
  const b = engine.body(id)
  const p = toGrid(clientX, clientY)
  drag = {
    id,
    mode: 'pointer',
    pointerId,
    grabX: p.x - (rect.x + b.ox),
    grabY: p.y - (rect.y + b.oy),
    lastX: clientX,
    lastY: clientY,
    lastT: performance.now(),
    skipId: null,
    snapshot: layoutNow,
  }
  Object.assign(b, { pinned: true, hold: 0, vx: 0, vy: 0, pvx: 0, pvy: 0 })
  b.liftTarget = 1
  engine.kick()
  liftedId.value = id
  announce(`${titleOf(id)} lifted, ${positionText(id)}.`)
  navigator.vibrate?.(8)
  window.addEventListener('pointermove', onDragMove)
  window.addEventListener('pointerup', onDragUp)
  window.addEventListener('pointercancel', onDragUp)
  window.addEventListener('keydown', onDragKey)
}

/* ------------------------------ long press ------------------------------ */

function onPressMove(e: PointerEvent): void {
  if (!press || e.pointerId !== press.pointerId) {
    return
  }
  press.x = e.clientX
  press.y = e.clientY
  // Moving first means scrolling (touch) or selecting (mouse), not lifting.
  if (
    Math.hypot(e.clientX - press.startX, e.clientY - press.startY) > PRESS_SLOP
  ) {
    cancelPress()
  }
}

function cancelPress(): void {
  if (press) {
    window.clearTimeout(press.timer)
  }
  press = null
  window.removeEventListener('pointermove', onPressMove)
  window.removeEventListener('pointerup', cancelPress)
  window.removeEventListener('pointercancel', cancelPress)
}

function startPress(e: PointerEvent, id: string): void {
  const target = e.target as HTMLElement
  if (
    drag
    || resizeId
    || e.button !== 0
    || target.closest('[data-no-press]')
  ) {
    return
  }
  cancelPress()
  press = {
    id,
    pointerId: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    x: e.clientX,
    y: e.clientY,
    timer: window.setTimeout(() => {
      const held = press
      cancelPress()
      if (held) {
        liftPointer(held.id, held.pointerId, held.x, held.y)
      }
    }, LONG_PRESS_MS),
  }
  window.addEventListener('pointermove', onPressMove)
  window.addEventListener('pointerup', cancelPress)
  window.addEventListener('pointercancel', cancelPress)
}

// A non-passive touchmove listener stops the page scrolling while a cell is
// held. Until the long press fires, touch scrolling is left alone.
function blockTouchMove(e: TouchEvent): void {
  if (drag?.mode === 'pointer' || resizeId) {
    e.preventDefault()
  }
}

/* -------------------------------- resize -------------------------------- */

function spanText(span: number): string {
  const shown = narrowNow ? narrowSpan(span) : span
  const cols = narrowNow ? NARROW_COLUMNS : COLUMNS
  return `${shown} of ${cols} columns, ${SIZE_LABEL[sizeForSpan(span, narrowNow)]}`
}

function applySpan(id: string, span: number): void {
  const list = layoutNow
  const entry = list.find(c => c.id === id)
  if (!entry || entry.span === span) {
    return
  }
  commit(
    list.map(c => (c.id === id ? { ...c, span } : c)),
    id,
  )
  announce(`${titleOf(id)} resized to ${spanText(span)}.`)
}

/**
 * Whole-column span from how far the handle moved since the press. Using the
 * delta (not the cell's left edge) keeps it stable when the cell wraps rows.
 * Narrow grids only toggle between half and full width.
 */
function spanFromPointer(clientX: number): number | null {
  const start = resizeStart
  const grid = gridRef.value
  if (!(start && grid)) {
    return null
  }
  const cols = narrowNow ? NARROW_COLUMNS : COLUMNS
  const colW = (grid.clientWidth + GAP) / cols
  const steps = Math.round((clientX - start.x) / colW)
  if (!narrowNow) {
    return clampSpan(start.span + steps)
  }
  const n = Math.max(1, Math.min(2, narrowSpan(start.span) + steps))
  if (n === 1) {
    return MIN_SPAN
  }
  return Math.max(3, start.span)
}

function onResizeMove(e: PointerEvent): void {
  const span = spanFromPointer(e.clientX)
  if (resizeId && span !== null) {
    applySpan(resizeId, span)
  }
}

function onResizeUp(): void {
  resizeId = null
  resizingId.value = null
  window.removeEventListener('pointermove', onResizeMove)
  window.removeEventListener('pointerup', onResizeUp)
  window.removeEventListener('pointercancel', onResizeUp)
}

function startResize(e: PointerEvent, id: string): void {
  if (drag || e.button !== 0) {
    return
  }
  e.preventDefault()
  cancelPress()
  resizeId = id
  resizeStart = {
    x: e.clientX,
    span: layoutNow.find(c => c.id === id)?.span ?? MIN_SPAN,
  }
  resizingId.value = id
  window.addEventListener('pointermove', onResizeMove)
  window.addEventListener('pointerup', onResizeUp)
  window.addEventListener('pointercancel', onResizeUp)
}

function onResizeKeyDown(e: KeyboardEvent, id: string): void {
  const entry = layoutNow.find(c => c.id === id)
  let delta = 0
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
    delta = 1
  }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    delta = -1
  }
  if (!entry || delta === 0) {
    return
  }
  e.preventDefault()
  let span = clampSpan(entry.span + delta)
  if (narrowNow) {
    span = delta > 0 ? Math.max(3, entry.span) : MIN_SPAN
  }
  applySpan(id, span)
}

/* ------------------------------- keyboard ------------------------------- */

/** Index of the closest cell in the row above or below. */
function verticalNeighbor(id: string, up: boolean): number {
  const list = layoutNow
  const cur = rects.get(id)
  let best = -1
  let bestDy = Number.POSITIVE_INFINITY
  let bestDx = Number.POSITIVE_INFINITY
  if (!cur) {
    return best
  }
  const cx = cur.x + cur.w / 2
  for (const [i, c] of list.entries()) {
    const r = rects.get(c.id)
    const inRow
      = r !== undefined
        && (up ? r.y + r.h <= cur.y + 1 : r.y >= cur.y + cur.h - 1)
    if (r && inRow) {
      const dy = Math.abs(r.y - cur.y)
      const dx = Math.abs(r.x + r.w / 2 - cx)
      if (dy < bestDy - 1 || (Math.abs(dy - bestDy) <= 1 && dx < bestDx)) {
        best = i
        bestDy = dy
        bestDx = dx
      }
    }
  }
  return best
}

function neighborIndex(id: string, key: string): number | null {
  const list = layoutNow
  const index = list.findIndex(c => c.id === id)
  if (key === 'ArrowLeft') {
    return Math.max(0, index - 1)
  }
  if (key === 'ArrowRight') {
    return Math.min(list.length - 1, index + 1)
  }
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const found = verticalNeighbor(id, key === 'ArrowUp')
    return found < 0 ? index : found
  }
  return null
}

function liftKeyboard(id: string): void {
  drag = {
    id,
    mode: 'keyboard',
    pointerId: -1,
    grabX: 0,
    grabY: 0,
    lastX: 0,
    lastY: 0,
    lastT: 0,
    skipId: null,
    snapshot: layoutNow,
  }
  engine.body(id).liftTarget = 1
  engine.kick()
  liftedId.value = id
  announce(
    `${titleOf(id)} lifted, ${positionText(id)}. Arrow keys move it, Space drops it, Escape cancels.`,
  )
}

function moveByKey(id: string, key: string): boolean {
  const to = neighborIndex(id, key)
  if (to === null) {
    return false
  }
  const list = layoutNow
  const from = list.findIndex(c => c.id === id)
  if (to === from) {
    announce(`${titleOf(id)} is at ${positionText(id)}.`)
    return true
  }
  reordering = true
  commit(moveItem(list, from, to), id)
  announce(`${titleOf(id)} moved to position ${to + 1} of ${list.length}.`)
  return true
}

function onGripKeyDown(e: KeyboardEvent, id: string): void {
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    if (drag?.id === id) {
      endDrag(false)
    }
    else if (!drag) {
      liftKeyboard(id)
    }
    return
  }
  if (drag?.id !== id || drag.mode !== 'keyboard') {
    return
  }
  if (e.key === 'Escape') {
    e.preventDefault()
    reordering = true
    endDrag(true)
    return
  }
  if (moveByKey(id, e.key)) {
    e.preventDefault()
  }
}

function onGripBlur(id: string): void {
  if (drag?.mode === 'keyboard' && drag.id === id && !reordering) {
    endDrag(false)
  }
}

function onGripPointerDown(e: PointerEvent, id: string): void {
  if (e.button === 0) {
    e.preventDefault()
    cancelPress()
    liftPointer(id, e.pointerId, e.clientX, e.clientY)
  }
}

function setPointed(id: string, on: boolean): void {
  if (on) {
    pointedId.value = id
  }
  else if (pointedId.value === id) {
    pointedId.value = null
  }
}

function setCell(id: string, el: Element | ComponentPublicInstance | null): void {
  if (el) {
    engine.els.set(id, el as HTMLElement)
  }
  else {
    engine.els.delete(id)
  }
}

function setGrip(id: string, el: Element | ComponentPublicInstance | null): void {
  if (el) {
    grips.set(id, el as HTMLButtonElement)
  }
  else {
    grips.delete(id)
  }
}

/* ------------------------------- lifecycle ------------------------------ */

let resizeObserver: ResizeObserver | null = null
let motionQuery: MediaQueryList | null = null
function syncReduced(): void {
  engine.reduced = motionQuery?.matches ?? false
}

onMounted(() => {
  measure()
  // Container width decides the 2- or 6-column layout; re-measure on resize.
  const wrap = wrapRef.value
  if (wrap) {
    resizeObserver = new ResizeObserver(() => {
      const isNarrow = wrap.clientWidth < NARROW_BELOW
      narrowNow = isNarrow
      narrow.value = isNarrow
      measure()
      placeDragged()
    })
    resizeObserver.observe(wrap)
  }
  // Reduced motion is read after mount, so it never changes the first render.
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  syncReduced()
  motionQuery.addEventListener('change', syncReduced)
  gridRef.value?.addEventListener('touchmove', blockTouchMove, { passive: false })
})

// Clean up timers, listeners and the loop on unmount.
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  motionQuery?.removeEventListener('change', syncReduced)
  gridRef.value?.removeEventListener('touchmove', blockTouchMove)
  cancelPress()
  removeDragListeners()
  onResizeUp()
  engine.stop()
})

const activeId = computed(() => liftedId.value ?? resizingId.value ?? pointedId.value)
const columnCount = computed(() => (narrow.value ? NARROW_COLUMNS : COLUMNS))

// While a cell is held or resized, a dot sits at every gutter crossing
// so the slots it can land in read like a cutting mat.
const showSlots = computed(() => liftedId.value !== null || resizingId.value !== null)
const slotRows = ref(0)
watch(
  [showSlots, layoutKey, narrow, () => props.rowHeight],
  () => {
    const grid = gridRef.value
    if (!(showSlots.value && grid)) {
      return
    }
    slotRows.value = Math.max(
      1,
      Math.round((grid.offsetHeight + GAP) / (props.rowHeight + GAP)),
    )
  },
  { flush: 'post' },
)
const slotDots = computed(() => {
  const dots: { key: string, cx: string, cy: string }[] = []
  if (showSlots.value && slotRows.value > 0) {
    for (let col = 0; col <= columnCount.value; col++) {
      for (let row = 0; row <= slotRows.value; row++) {
        dots.push({
          key: `${col}:${row}`,
          cx: `${(col / columnCount.value) * 100}%`,
          cy: `${(row / slotRows.value) * 100}%`,
        })
      }
    }
  }
  return dots
})
</script>

<template>
  <div
    ref="wrap"
    :class="cn(
      '@container/wg w-full max-w-4xl [--wg-accent:var(--color-blue-600)] dark:[--wg-accent:var(--color-blue-400)]',
      props.class,
    )"
  >
    <div
      ref="grid"
      class="relative grid @xl/wg:grid-flow-row grid-flow-row-dense @xl/wg:grid-cols-6 grid-cols-2 [perspective:1400px]"
      :style="{ gap: `${GAP}px`, gridAutoRows: `${rowHeight}px` }"
    >
      <svg
        v-if="slotDots.length > 0"
        aria-hidden="true"
        class="pointer-events-none absolute overflow-visible text-zinc-400 dark:text-zinc-600"
        :style="{
          top: `${-GAP / 2}px`,
          left: `${-GAP / 2}px`,
          width: `calc(100% + ${GAP}px)`,
          height: `calc(100% + ${GAP}px)`,
        }"
      >
        <circle
          v-for="dot in slotDots"
          :key="dot.key"
          :cx="dot.cx"
          :cy="dot.cy"
          fill="currentColor"
          :r="1.5"
        />
      </svg>
      <WidgetCell
        v-for="{ entry, item } in cells"
        :key="entry.id"
        :cell-ref="el => setCell(entry.id, el)"
        :dimmed="activeId !== null && activeId !== entry.id"
        :grip-ref="el => setGrip(entry.id, el)"
        :instructions-id="instructionsId"
        :item="item"
        :lifted="liftedId === entry.id"
        :narrow="narrow"
        :span="entry.span"
        @focus-change="on => setPointed(entry.id, on)"
        @grip-blur="onGripBlur(entry.id)"
        @grip-key-down="e => onGripKeyDown(e, entry.id)"
        @grip-pointer-down="e => onGripPointerDown(e, entry.id)"
        @pointed="on => setPointed(entry.id, on)"
        @press-start="e => startPress(e, entry.id)"
        @resize-key-down="e => onResizeKeyDown(e, entry.id)"
        @resize-pointer-down="e => startResize(e, entry.id)"
      />
    </div>
    <p :id="instructionsId" class="sr-only">
      Press Space to pick up. Use the arrow keys to move, Space to drop and
      Escape to cancel. With a pointer, press and hold a widget, then drag it.
    </p>
    <p aria-live="assertive" class="sr-only">
      {{ message }}
    </p>
  </div>
</template>
