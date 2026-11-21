<!--
  Page Flip: a book you turn by the corner. Drag a page over the spine or tap to turn it.
  Ported from Kokonut UI's page-flip (https://kokonutui.com/docs/cards/page-flip, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { PageNode, Pt, Turn } from './fold'
import { animate, useReducedMotion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_PAGES } from './defaults'
import { centerShift, DRAG_SLOP, foldStyles, HIDDEN, len, lerp, onePage, PEEK_MAX, PEEK_ZONE, SETTLE, SINGLE_BELOW, sub, TURN, twoPages, within } from './fold'
import NavButton from './NavButton.vue'
import { PageContent } from './PageContent'
import Paper from './Paper.vue'

export interface PageFlipProps {
  /** Pages in reading order. The first is the cover, alone on the right. Each is a component, a vnode, plain text, or `null` for blank paper. */
  pages?: PageNode[]
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<PageFlipProps>(), {
  pages: () => DEFAULT_PAGES,
})

const emit = defineEmits<{
  /** Called with the spread index after a page settles. */
  spreadChange: [spread: number]
}>()

const reduceMotion = useReducedMotion()
const bookRef = useTemplateRef<HTMLDivElement>('book')
const frameRef = useTemplateRef<HTMLDivElement>('frame')
const size = shallowRef({ w: 0, h: 0 })
/** Narrow frames show one page at a time; the spine sits off to the left. */
const single = shallowRef(false)
// The spread on two pages, or the page on one.
const spread = shallowRef(0)
const turn = shallowRef<Turn | null>(null)
/** The spread a committed turn is heading for, so the book recenters with it. */
const heading = shallowRef<number | null>(null)
let press: { start: Pt, dragging: boolean, back?: boolean } | null = null
let anim: ReturnType<typeof animate> | null = null
let playing = false
/** A turn that will finish on its own: presses wait for it. */
let committing = false
let observer: ResizeObserver | null = null

const spreads = computed(() => (single.value ? props.pages.length : Math.floor(props.pages.length / 2) + 1))

onMounted(() => {
  const book = bookRef.value
  const frame = frameRef.value
  if (!(book && frame)) {
    return
  }
  const measure = (): void => {
    const narrow = frame.clientWidth < SINGLE_BELOW
    if (narrow !== single.value) {
      single.value = narrow
      // Keep the same page in view when the layout changes.
      const s = spread.value
      spread.value = narrow ? Math.max(0, 2 * s - 1) : Math.ceil(s / 2)
    }
    size.value = { w: book.clientWidth / 2, h: book.clientHeight }
  }
  measure()
  observer = new ResizeObserver(measure)
  observer.observe(frame)
  observer.observe(book)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  anim?.stop()
})

function stop(): void {
  anim?.stop()
  playing = false
}

function setAt(next: Turn | null): void {
  turn.value = next
}

/** Keeps the corner where paper can reach: the page stays on its spine. */
function reach(p: Pt, corner: Pt): Pt {
  const { w, h } = size.value
  const spineSame = { x: w, y: corner.y }
  const spineOther = { x: w, y: corner.y === 0 ? h : 0 }
  return within(within(p, spineSame, w), spineOther, Math.hypot(w, h))
}

function cornerFor(dir: 1 | -1, y: number): Pt {
  return {
    x: dir === 1 ? 2 * size.value.w : 0,
    y: y < size.value.h / 2 ? 0 : size.value.h,
  }
}

/** Runs the corner from where it is to `to`, lifting it on the way over. */
function run(from: Turn, to: Pt, complete: boolean): void {
  stop()
  const start = from.at
  const lift = complete ? size.value.h * 0.14 * (from.corner.y === 0 ? 1 : -1) : 0
  committing = complete
  const next = spread.value + from.dir
  if (complete) {
    heading.value = next
  }
  playing = true
  anim = animate(0, 1, {
    ...(complete ? TURN : SETTLE),
    onUpdate: (t: number) => {
      const p = lerp(start, to, t)
      setAt({
        ...from,
        at: { x: p.x, y: p.y + Math.sin(Math.PI * t) * lift },
      })
    },
    onComplete: () => {
      playing = false
      committing = false
      setAt(null)
      heading.value = null
      if (complete) {
        spread.value = next
        emit('spreadChange', next)
      }
    },
  })
}

function canTurn(dir: 1 | -1): boolean {
  return dir === 1 ? spread.value < spreads.value - 1 : spread.value > 0
}

function go(dir: 1 | -1): void {
  const { w, h } = size.value
  if (!(canTurn(dir) && w) || committing) {
    return
  }
  if (reduceMotion.value) {
    spread.value += dir
    emit('spreadChange', spread.value)
    return
  }
  const corner = cornerFor(dir, h)
  run(
    { dir, corner, at: { x: corner.x - dir * 1, y: corner.y - 1 } },
    { x: corner.x - dir * 2 * w, y: corner.y },
    true,
  )
}

function local(event: PointerEvent): Pt {
  const rect = bookRef.value?.getBoundingClientRect()
  return rect
    ? { x: event.clientX - rect.left, y: event.clientY - rect.top }
    : { x: 0, y: 0 }
}

function onPointerDown(event: PointerEvent): void {
  const { w } = size.value
  if (event.button !== 0 || !w || committing) {
    return
  }
  const p = local(event)
  // On one page, its left edge goes back and the rest turns forward.
  const backZone = single.value && p.x < w * 1.3
  const dir: 1 | -1 = p.x >= w && !backZone ? 1 : -1
  if (!canTurn(dir)) {
    return
  }
  if (reduceMotion.value) {
    // No corner to drag: a press turns the page in place.
    go(dir)
    return
  }
  stop()
  const target = event.currentTarget as HTMLDivElement
  target.setPointerCapture(event.pointerId)
  press = { start: p, dragging: false }
  if (single.value && dir === -1) {
    press = { start: p, dragging: false, back: true }
    return
  }
  const current = turn.value
  const corner = current?.dir === dir ? current.corner : cornerFor(dir, p.y)
  setAt({ dir, corner, at: current?.dir === dir ? current.at : corner })
}

/** A corner near the pointer lifts a little, inviting the turn. */
function peek(p: Pt): void {
  const dir: 1 | -1 = p.x >= size.value.w ? 1 : -1
  const corner = cornerFor(dir, p.y)
  const near = canTurn(dir) && len(sub(p, corner)) < PEEK_ZONE
  const current = turn.value
  if (!near) {
    if (current) {
      run(current, current.corner, false)
    }
    return
  }
  stop()
  const toward = sub(p, corner)
  const l = Math.max(1, len(toward))
  const lift = Math.min(PEEK_MAX, l * 0.6 + 14)
  setAt({
    dir,
    corner,
    at: reach(
      {
        x: corner.x + (toward.x / l) * lift,
        y: corner.y + (toward.y / l) * lift,
      },
      corner,
    ),
  })
}

function onPointerMove(event: PointerEvent): void {
  const p = local(event)
  const current = turn.value
  if (press?.back) {
    press.dragging ||= len(sub(p, press.start)) >= DRAG_SLOP
    return
  }
  if (press && current) {
    if (!press.dragging && len(sub(p, press.start)) < DRAG_SLOP) {
      return
    }
    press.dragging = true
    setAt({ ...current, at: reach(p, current.corner) })
    return
  }
  if (event.pointerType === 'mouse' && !playing && !reduceMotion.value) {
    peek(p)
  }
}

function onPointerUp(): void {
  const pressed = press
  const current = turn.value
  press = null
  if (pressed?.back) {
    if (!pressed.dragging) {
      go(-1)
    }
    return
  }
  // Only a press that started on the page turns it: a release after a
  // right click, or a press that began outside, leaves a peek to settle.
  if (!(pressed && current)) {
    return
  }
  // A tap turns the page; a drag turns it once the corner crosses the spine.
  const { w } = size.value
  const crossed = current.dir === 1 ? current.at.x < w : current.at.x > w
  const complete = pressed.dragging ? crossed : true
  run(
    current,
    complete
      ? {
          x: current.corner.x - current.dir * 2 * w,
          y: current.corner.y,
        }
      : current.corner,
    complete,
  )
}

function onPointerLeave(): void {
  const current = turn.value
  if (!press && current && !playing) {
    run(current, current.corner, false)
  }
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault()
    go(event.key === 'ArrowRight' ? 1 : -1)
  }
}

const fold = computed(() => (turn.value && size.value.w ? foldStyles(turn.value, size.value.w, size.value.h) : null))
const layers = computed(() => (single.value
  ? onePage(props.pages, spread.value, turn.value?.dir)
  : twoPages(props.pages, spread.value, turn.value?.dir)))
// A closed book sits centered: the cover alone, or the back alone.
const shift = computed(() => (single.value ? 0 : centerShift(twoPages(props.pages, heading.value ?? spread.value))))
const first = computed(() => (single.value ? spread.value + 1 : Math.max(1, 2 * spread.value)))
const last = computed(() => (single.value ? spread.value + 1 : Math.min(props.pages.length, 2 * spread.value + 1)))
const counter = computed(() => `${first.value === last.value ? `${first.value}` : `${first.value}–${last.value}`} of ${props.pages.length}`)
const shadow = computed(() => {
  const progress = fold.value?.progress ?? 0
  return `drop-shadow(0 ${2 + progress * 6}px ${6 + progress * 10}px rgb(0 0 0 / ${0.12 + (1 - progress) * 0.1}))`
})
const backNode = computed(() => {
  const back = layers.value.back
  return back === HIDDEN ? undefined : back
})
</script>

<template>
  <div
    ref="frame"
    :class="cn(
      'flex w-full max-w-2xl flex-col items-center overflow-x-clip',
      props.class,
    )"
  >
    <div
      :class="cn(
        'shrink-0 rounded-sm motion-reduce:transition-none',
        single
          ? 'w-[200%] self-start'
          : 'w-full transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]',
      )"
      :style="{ transform: `translateX(${single ? -50 : shift * 100}%)` }"
    >
      <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
      <div
        ref="book"
        class="relative aspect-[3/2] w-full touch-none select-none"
        @pointercancel="onPointerUp"
        @pointerdown="onPointerDown"
        @pointerleave="onPointerLeave"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
      >
        <Paper v-if="layers.left !== undefined" side="left">
          <PageContent :node="layers.left" />
        </Paper>
        <Paper v-if="layers.right !== undefined" side="right">
          <PageContent :node="layers.right" />
        </Paper>
        <Paper v-if="turn && fold && layers.turning !== undefined" :side="turn.dir === 1 ? 'right' : 'left'" :style="fold.front">
          <PageContent :node="layers.turning" />
        </Paper>
        <Paper v-if="turn && !fold && layers.turning !== undefined" :side="turn.dir === 1 ? 'right' : 'left'">
          <PageContent :node="layers.turning" />
        </Paper>
        <!-- The shadow sits on a wrapper: a clip on the same element would cut it off. -->
        <div
          v-if="turn && fold && layers.back !== undefined && layers.back !== HIDDEN"
          class="pointer-events-none absolute inset-0"
          :style="{ filter: shadow }"
        >
          <Paper back :side="turn.dir === 1 ? 'right' : 'left'" :style="fold.flap">
            <PageContent :node="backNode" />
          </Paper>
        </div>
      </div>
    </div>

    <div class="mt-5 flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
      <NavButton
        :disabled="spread === 0"
        label="Previous page"
        @click="go(-1)"
        @keydown="onKeyDown"
      >
        <path d="M10 4 6 8l4 4" />
      </NavButton>
      <span aria-live="polite" class="min-w-24 text-center tabular-nums">{{ counter }}</span>
      <NavButton
        :disabled="spread === spreads - 1"
        label="Next page"
        @click="go(1)"
        @keydown="onKeyDown"
      >
        <path d="m6 4 4 4-4 4" />
      </NavButton>
    </div>
  </div>
</template>
