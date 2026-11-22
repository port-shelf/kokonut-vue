<!--
  Morphic Navbar（上游标题 Split Nav）：围绕当前链接裂开的导航栏，支持拖动擦洗、甩动投射和可选的紧凑折叠。
  移植自 Kokonut UI 的 morphic-navbar（https://kokonutui.com/docs/navigation/morphic-navbar，MIT）。
-->
<script lang="ts">
</script>

<script setup lang="ts">
import type { MotionValue } from 'motion-v'
import type { HTMLAttributes } from 'vue'
import type { BarLayout } from './utils'
import { animate, motion, motionValue, useMotionValue, useReducedMotion, useTransform } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_NAV_ITEMS } from './defaults'
import NavSegment from './NavSegment.vue'
import { CHEVRON_SIZE, clamp, findItemPath, foldedOffsets, indexAt, round2, splitOffsets } from './utils'

export interface NavItem {
  name: string
}

export interface MorphicNavbarProps {
  /** Links keyed by their href, in display order. */
  items?: Record<string, NavItem>
  /**
   * Initially active path. Defaults to the first item's path. When an item's
   * path matches the current route, that item is active instead.
   */
  defaultPath?: string
  /**
   * After 80px of page scroll, fold the bar down to the active link plus a
   * chevron that opens it again.
   */
  compact?: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<MorphicNavbarProps>(), {
  items: () => DEFAULT_NAV_ITEMS,
  compact: false,
})

/** Movement before a press turns into a scrub, in px. */
const DRAG_SLOP = 4
/** Seconds of release velocity added to where a flick lands. */
const PROJECTION = 0.16
/** Pointer samples older than this (ms) do not count toward release velocity. */
const VELOCITY_WINDOW = 90
/** Page scroll past which `compact` folds the bar, in px. */
const COMPACT_AFTER = 80

const SPRING = { type: 'spring', bounce: 0.15, visualDuration: 0.32 } as const

const SURFACE = 'bg-zinc-900 dark:bg-zinc-100'
const FOCUS_RING = 'outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-inset dark:focus-visible:ring-orange-600'

/** Where each key sends keyboard focus, from index `i` of `n` links. */
const KEY_MOVES: Record<string, (i: number, n: number) => number> = {
  ArrowLeft: i => i - 1,
  ArrowRight: i => i + 1,
  Home: () => 0,
  End: (_, n) => n - 1,
}

interface DragState {
  pointerId: number
  startX: number
  rowLeft: number
  scrubbing: boolean
  focus: number
  samples: { x: number, t: number }[]
}

function releaseVelocity(samples: DragState['samples'], now: number): number {
  const recent = samples.filter(s => now - s.t <= VELOCITY_WINDOW)
  const first = recent[0]
  const last = recent.at(-1)
  if (!(first && last) || last.t === first.t)
    return 0
  return ((last.x - first.x) / (last.t - first.t)) * 1000
}

const entries = computed(() => Object.entries(props.items))
const paths = computed(() => entries.value.map(([path]) => path))
const count = computed(() => entries.value.length)

// There is no router here, so the current route is the page's pathname,
// read after mount (and on back/forward) to stay SSR-safe.
const pathname = ref<string | null>(null)
const activePath = ref(props.defaultPath ?? paths.value[0] ?? '/')
const activeIndex = computed(() => paths.value.indexOf(findItemPath(paths.value, activePath.value) ?? ''))

/** Where a scrub or keyboard focus has moved the split, before committing. */
const previewIndex = ref<number | null>(null)
const hoverIndex = ref<number | null>(null)
const keyboardInside = ref(false)
const scrubbing = ref(false)

/** True once the page has scrolled past `COMPACT_AFTER`, when enabled. */
const scrolledPast = ref(false)
/** Scroll position when the chevron opened the bar; folds again after another `COMPACT_AFTER`. */
const openedAt = ref<number | null>(null)
const userOpen = computed(() => openedAt.value !== null)

const folded = computed(() =>
  props.compact && scrolledPast.value && !userOpen.value && !keyboardInside.value && !scrubbing.value && activeIndex.value >= 0,
)
const highlightIndex = computed(() => previewIndex.value ?? activeIndex.value)

// One spring-driven offset per link, rebuilt only when the count changes.
// The first split only seeds new values; later moves animate them.
const makeXs = (): MotionValue<number>[] => splitOffsets(count.value, activeIndex.value, null).map(x => motionValue(x))
const xs = shallowRef(makeXs())
watch(count, () => {
  xs.value = makeXs()
})
const fold = useMotionValue(0)
const chevronX = useMotionValue(0)
const chevronTransform = useTransform(() => `translate3d(${chevronX.get()}px,0,0)`)

const row = useTemplateRef<HTMLDivElement>('row')
let layout: BarLayout | null = null
let drag: DragState | null = null
let instant = false
let suppressClick = false
let suppressTimer: ReturnType<typeof setTimeout> | undefined
let resizeObserver: ResizeObserver | undefined
const reduceMotion = useReducedMotion()

const linkEls = (): HTMLAnchorElement[] => Array.from(row.value?.querySelectorAll<HTMLAnchorElement>('[data-nav-link]') ?? [])

/** Measures the links' natural (untransformed) positions. */
function measure(): void {
  const el = row.value
  if (!el)
    return
  const boxes = linkEls().slice(0, count.value).map(link => link.parentElement)
  layout = {
    centers: boxes.map(box => (box ? box.offsetLeft + box.offsetWidth / 2 : 0)),
    widths: boxes.map(box => box?.offsetWidth ?? 0),
    rowWidth: el.offsetWidth,
  }
}

/** Sends every offset towards where the current state says it belongs. */
function retarget(now: boolean): void {
  const jump = now || reduceMotion.value === true
  const to = (value: MotionValue<number>, target: number): void => {
    if (jump)
      value.jump(target)
    else
      animate(value, target, SPRING)
  }
  let targets: number[]
  let chevron: number
  if (folded.value && layout) {
    const result = foldedOffsets(layout, activeIndex.value)
    targets = result.xs
    chevron = result.chevron
  }
  else {
    const focus = drag?.scrubbing ? drag.focus : highlightIndex.value
    targets = splitOffsets(count.value, focus, drag?.scrubbing ? null : hoverIndex.value)
    // Unfolded, the chevron waits tucked behind the active link.
    const anchor = Math.max(0, activeIndex.value)
    chevron = (layout?.centers[anchor] ?? 0) + (targets[anchor] ?? 0)
  }
  for (const [i, value] of xs.value.entries())
    to(value, targets[i] ?? 0)
  to(chevronX, round2(chevron - CHEVRON_SIZE / 2))
  to(fold, folded.value ? 1 : 0)
}

watch([activeIndex, highlightIndex, hoverIndex, folded, count], () => {
  retarget(instant)
  instant = false
}, { flush: 'post' })

watch(count, measure, { flush: 'post' })

function syncRoute(): void {
  pathname.value = window.location.pathname
}

// Follow the route when it changes to one of the items, so the active link
// stays right after the back button. Clicks still update it right away.
// In-page anchors (the demo) never match.
watch(pathname, (current) => {
  const routePath = findItemPath(paths.value, current)
  if (routePath)
    activePath.value = routePath
})

let frame = 0
function updateScrolled(): void {
  frame = 0
  scrolledPast.value = window.scrollY > COMPACT_AFTER
}
function onScroll(): void {
  if (!frame)
    frame = requestAnimationFrame(updateScrolled)
}
function onOpenedScroll(): void {
  if (openedAt.value !== null && Math.abs(window.scrollY - openedAt.value) > COMPACT_AFTER)
    openedAt.value = null
}
function onWindowScroll(): void {
  onScroll()
  onOpenedScroll()
}

function listenScroll(): void {
  window.removeEventListener('scroll', onWindowScroll)
  if (props.compact) {
    updateScrolled()
    window.addEventListener('scroll', onWindowScroll, { passive: true })
  }
  else {
    scrolledPast.value = false
  }
}

watch(() => props.compact, () => {
  if (typeof window !== 'undefined')
    listenScroll()
})
watch(scrolledPast, (past) => {
  if (!past)
    openedAt.value = null
})

onMounted(() => {
  measure()
  if (row.value) {
    resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(row.value)
  }
  syncRoute()
  window.addEventListener('popstate', syncRoute)
  listenScroll()
  // The first render matches upstream's seeded split; settle any state that
  // the mounted route or scroll position changed without animating.
  retarget(true)
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  window.removeEventListener('popstate', syncRoute)
  window.removeEventListener('scroll', onWindowScroll)
  cancelAnimationFrame(frame)
  clearTimeout(suppressTimer)
})

function selectIndex(index: number): void {
  const path = paths.value[index]
  if (path !== undefined)
    activePath.value = path
}

function toFocus(clientX: number, d: DragState): number {
  return clamp(indexAt(layout?.centers ?? [], clientX - d.rowLeft), 0, count.value - 1)
}

function onPointerDown(event: PointerEvent): void {
  const target = event.target as HTMLElement
  if (event.button !== 0 || folded.value || target.closest('[data-chevron]'))
    return
  drag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    rowLeft: (event.currentTarget as HTMLElement).getBoundingClientRect().left,
    scrubbing: false,
    focus: highlightIndex.value,
    samples: [{ x: event.clientX, t: event.timeStamp }],
  }
}

function onPointerMove(event: PointerEvent): void {
  const d = drag
  if (!d || d.pointerId !== event.pointerId)
    return
  if (!d.scrubbing) {
    if (Math.abs(event.clientX - d.startX) < DRAG_SLOP)
      return
    d.scrubbing = true
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
    scrubbing.value = true
    hoverIndex.value = null
  }
  d.samples.push({ x: event.clientX, t: event.timeStamp })
  if (d.samples.length > 12)
    d.samples.shift()
  d.focus = toFocus(event.clientX, d)
  previewIndex.value = Math.round(d.focus)
  retarget(false)
}

function endDrag(event: PointerEvent, commit: boolean): void {
  const d = drag
  if (!d || d.pointerId !== event.pointerId)
    return
  drag = null
  if (!d.scrubbing)
    return
  scrubbing.value = false
  previewIndex.value = null
  if (!commit) {
    retarget(false)
    return
  }
  // A flick lands where its velocity would carry it, so it can skip links.
  const velocity = releaseVelocity(d.samples, event.timeStamp)
  const index = Math.round(toFocus(event.clientX + velocity * PROJECTION, d))
  // The browser still sends a click for this press; swallow it and fire
  // the chosen link's own click so the anchor's own handling runs.
  suppressClick = true
  clearTimeout(suppressTimer)
  suppressTimer = setTimeout(() => {
    suppressClick = false
  }, 0)
  selectIndex(index)
  linkEls()[index]?.click()
}

function onClickCapture(event: MouseEvent): void {
  if (suppressClick && event.isTrusted) {
    suppressClick = false
    event.preventDefault()
    event.stopPropagation()
  }
}

function onKeyDown(event: KeyboardEvent): void {
  const move = KEY_MOVES[event.key]
  const links = linkEls()
  const from = links.indexOf(document.activeElement as HTMLAnchorElement)
  if (!move || from < 0)
    return
  event.preventDefault()
  const next = clamp(move(from, count.value), 0, count.value - 1)
  instant = true
  previewIndex.value = next
  links[next]?.focus()
}

function onLinkFocus(index: number, event: FocusEvent): void {
  if ((event.currentTarget as HTMLElement).matches(':focus-visible')) {
    // Keyboard moves are instant: no spring for something done this often.
    instant = true
    keyboardInside.value = true
    previewIndex.value = index
  }
}

function onRowBlur(event: FocusEvent): void {
  if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) {
    instant = true
    keyboardInside.value = false
    previewIndex.value = null
  }
}

function onHover(index: number, event: PointerEvent, entering: boolean): void {
  if (event.pointerType !== 'mouse' || drag?.scrubbing)
    return
  if (entering)
    hoverIndex.value = index
  else if (hoverIndex.value === index)
    hoverIndex.value = null
}

function openFolded(): void {
  openedAt.value = window.scrollY
  linkEls()[activeIndex.value]?.focus({ preventScroll: true })
}
</script>

<template>
  <nav aria-label="Main" :class="cn('flex justify-center px-4 py-2', props.class)">
    <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
    <div
      ref="row"
      class="relative flex touch-pan-y select-none items-center"
      @click.capture="onClickCapture"
      @focusout="onRowBlur"
      @keydown="onKeyDown"
      @pointercancel="endDrag($event, false)"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="endDrag($event, true)"
    >
      <NavSegment
        v-for="([path, { name }], index) in entries"
        :key="`${count}-${path}`"
        :current="index === activeIndex"
        :fold="fold"
        :hidden="folded && index !== activeIndex"
        :highlighted="index === highlightIndex"
        :href="path"
        :name="name"
        :next-x="xs[index + 1]"
        :pinned="index === activeIndex"
        :prev-x="xs[index - 1]"
        :x="xs[index] ?? fold"
        @focus="onLinkFocus(index, $event)"
        @hover="(event, entering) => onHover(index, event, entering)"
        @select="selectIndex(index)"
      />
      <!-- The chevron is tabindex -1 and inert-looking while the bar is open, so hiding it from assistive tech is correct then. -->
      <!-- eslint-disable-next-line vue-a11y/no-aria-hidden-on-focusable -->
      <motion.button
        v-if="compact"
        :aria-expanded="!folded"
        :aria-hidden="!folded"
        aria-label="Show all links"
        :class="cn(
          'absolute top-0 left-0 flex size-9 items-center justify-center rounded-xl text-zinc-400 transition-colors duration-150 hover:text-zinc-100 dark:text-zinc-500 dark:hover:text-zinc-800',
          SURFACE,
          FOCUS_RING,
          folded ? 'z-30' : 'pointer-events-none z-0',
        )"
        data-chevron=""
        :style="{ transform: chevronTransform, opacity: fold }"
        :tabindex="folded ? 0 : -1"
        type="button"
        @click="openFolded"
      >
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
          <path d="m6 9 6 6 6-6" />
        </svg>
      </motion.button>
    </div>
  </nav>
</template>
