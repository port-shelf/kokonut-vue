<!--
  Swipe Tabs: tabs with a swipeable panel, a drag-tracked indicator and spring physics.
  Ported from Kokonut UI's smooth-tab (https://kokonutui.com/docs/navigation/smooth-tab, MIT).
-->
<script setup lang="ts">
import type { AnimationPlaybackControls } from 'motion-v'
import type { HTMLAttributes } from 'vue'
import type { Drag, SwipeTabItem, TabRect } from './tabs'
import { animate, useMotionValue } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_TABS } from './defaults'
import { TabContent } from './TabContent'
import {
  AXIS_LOCK,
  clamp,
  EASE_OUT,
  indicatorRect,
  NEIGHBOUR_OPACITY,
  rubberBand,
  SPRING,
  SWIPE_VELOCITY,
  VELOCITY_WINDOW,
} from './tabs'

export interface SmoothTabProps {
  items?: SwipeTabItem[]
  defaultTabId?: string
  /** The selected tab id, for a controlled tab. Pair it with `change`, or use `v-model:value`. */
  value?: string
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
  /** Background classes for the indicator: the one accent. */
  activeColor?: string
  /** Text color classes for the label sitting on the indicator. */
  activeTextColor?: string
  /** Accessible name for the tab list. */
  label?: string
}

const props = withDefaults(defineProps<SmoothTabProps>(), {
  items: () => DEFAULT_TABS,
  defaultTabId: undefined,
  value: undefined,
  activeColor: 'bg-zinc-900 dark:bg-zinc-100',
  activeTextColor: 'text-white dark:text-zinc-900',
  label: 'Sections',
})

const emit = defineEmits<{
  /** Called with the tab id whenever a different tab is picked. */
  'change': [tabId: string]
  /** Same as `change`, so `v-model:value` works. */
  'update:value': [tabId: string]
}>()

// The styles the paint loop writes (track transform, panel opacity, the
// indicator's clip) are never bound with `:style`: a re-render would write
// the bound values back over the loop's. This directive gives them their
// first value once, on the server as an inline style and on the client when
// the element is created.
const vInitialStyle = {
  mounted(el: HTMLElement, binding: { value: Record<string, string> }): void {
    Object.assign(el.style, binding.value)
  },
  getSSRProps(binding: { value: Record<string, string> }): { style: Record<string, string> } {
    return { style: binding.value }
  },
}

const count = computed(() => props.items.length)
function indexOf(id: string | undefined): number {
  return Math.max(props.items.findIndex(item => item.id === id), 0)
}

const uncontrolled = ref(indexOf(props.defaultTabId))
const selected = computed(() =>
  props.value === undefined
    ? clamp(uncontrolled.value, 0, Math.max(count.value - 1, 0))
    : indexOf(props.value),
)
// Captured once, so a re-render never rewrites the imperatively painted styles.
const initial = selected.value

// Fractional tab position: 0 … count - 1, beyond while rubber-banding.
// It drives the panel track, the indicator and the label clip directly,
// so a drag never re-renders Vue.
const progress = useMotionValue(initial)

const baseId = useId()
const tablistRef = useTemplateRef<HTMLDivElement>('tablist')
const overlayRef = useTemplateRef<HTMLDivElement>('overlay')
const trackRef = useTemplateRef<HTMLDivElement>('track')
const tabRefs: (HTMLButtonElement | null)[] = []
const panelRefs: (HTMLDivElement | null)[] = []
let rects: TabRect[] = []
let size = { width: 0, height: 0 }
let anim: AnimationPlaybackControls | null = null
let target = initial
let drag: Drag | null = null
let suppressClick = false
let reducedMotion = false

function paint(p: number): void {
  const n = count.value
  const track = trackRef.value
  if (track) {
    track.style.transform = `translate3d(${(-p * 100) / n}%, 0, 0)`
  }
  panelRefs.forEach((panel, i) => {
    if (panel) {
      const d = Math.min(Math.abs(p - i), 1)
      panel.style.opacity = String(1 - d * (1 - NEIGHBOUR_OPACITY))
    }
  })
  const overlay = overlayRef.value
  const r = indicatorRect(rects, p)
  if (overlay && r) {
    const right = size.width - r.left - r.width
    const bottom = size.height - r.top - r.height
    overlay.style.clipPath = `inset(${r.top}px ${right}px ${bottom}px ${r.left}px round ${r.height / 2}px)`
  }
}

// Measures the tabs once mounted, again on resize and font load, and again
// when the number of tabs changes.
let stopMeasure: (() => void) | null = null
function startMeasure(): void {
  stopMeasure?.()
  stopMeasure = null
  const tablist = tablistRef.value
  if (!tablist) {
    return
  }
  const n = count.value
  let alive = true
  const measure = (): void => {
    if (!alive) {
      return
    }
    // Sub-pixel rects, so the clip lines up with the labels exactly.
    // Divided by the list's scale in case an ancestor is transformed.
    const box = tablist.getBoundingClientRect()
    const ratio = box.width / (tablist.offsetWidth || 1)
    // offsetWidth is rounded: only a real transform counts as a scale.
    const scale = Math.abs(ratio - 1) < 0.01 ? 1 : ratio
    size = { width: box.width / scale, height: box.height / scale }
    rects = tabRefs.slice(0, n).map((tab) => {
      const r = tab?.getBoundingClientRect()
      return r
        ? {
            left: (r.left - box.left) / scale,
            width: r.width / scale,
            top: (r.top - box.top) / scale,
            height: r.height / scale,
          }
        : { left: 0, width: 0, top: 0, height: 0 }
    })
    paint(progress.get())
  }
  measure()
  const observer = new ResizeObserver(measure)
  observer.observe(tablist)
  document.fonts.ready.then(measure).catch(() => undefined)
  stopMeasure = () => {
    alive = false
    observer.disconnect()
  }
}

let unsubscribe: (() => void) | null = null
let query: MediaQueryList | null = null
function syncMotion(): void {
  reducedMotion = query?.matches ?? false
}

onMounted(() => {
  startMeasure()
  unsubscribe = progress.on('change', paint)
  query = window.matchMedia('(prefers-reduced-motion: reduce)')
  syncMotion()
  query.addEventListener('change', syncMotion)
})

watch(count, () => {
  startMeasure()
}, { flush: 'post' })

onBeforeUnmount(() => {
  stopMeasure?.()
  unsubscribe?.()
  query?.removeEventListener('change', syncMotion)
  anim?.stop()
})

/** Moves the position to a tab. `velocity` is in tabs per second. */
function settle(index: number, opts: { instant?: boolean, velocity?: number } = {}): void {
  target = index
  anim?.stop()
  anim = null
  if (opts.instant) {
    progress.jump(index)
    return
  }
  anim = reducedMotion
    ? animate(progress, index, { duration: 0.15, ease: EASE_OUT })
    : animate(progress, index, { ...SPRING, velocity: opts.velocity ?? 0 })
}

function select(index: number, opts?: { instant?: boolean, velocity?: number }): void {
  const next = clamp(index, 0, count.value - 1)
  settle(next, opts)
  if (next !== selected.value) {
    uncontrolled.value = next
    const id = props.items[next]?.id
    if (id !== undefined) {
      emit('change', id)
      emit('update:value', id)
    }
  }
}

// A controlled `value` changed from outside: follow it.
watch(selected, (index) => {
  if (index !== target && !drag) {
    settle(index)
  }
})

function handleKeyDown(e: KeyboardEvent, i: number): void {
  const n = count.value
  const keys: Record<string, number> = {
    ArrowRight: (i + 1) % n,
    ArrowLeft: (i - 1 + n) % n,
    Home: 0,
    End: n - 1,
  }
  const next = keys[e.key]
  if (next === undefined) {
    return
  }
  e.preventDefault()
  tabRefs[next]?.focus()
  // A held key repeats faster than any spring settles: jump instead.
  select(next, { instant: e.repeat })
}

function onPointerDown(e: PointerEvent): void {
  if (count.value < 2 || (e.pointerType === 'mouse' && e.button !== 0)) {
    return
  }
  drag = {
    pointerId: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    startProgress: progress.get(),
    axis: null,
    width: (e.currentTarget as HTMLElement).clientWidth || 1,
    samples: [{ x: e.clientX, t: e.timeStamp }],
  }
}

function lockAxis(current: Drag, e: PointerEvent): void {
  const dx = e.clientX - current.startX
  const dy = e.clientY - current.startY
  if (Math.max(Math.abs(dx), Math.abs(dy)) < AXIS_LOCK) {
    return
  }
  // Vertical wins ties: the page scroll is what most people are after.
  current.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
  if (current.axis === 'x') {
    // Catch the panel mid-flight, and keep the swipe alive when the
    // pointer leaves the panel.
    anim?.stop()
    current.startProgress = progress.get()
    current.startX = e.clientX
    current.samples = [{ x: e.clientX, t: e.timeStamp }]
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    el.dataset.dragging = ''
  }
}

function onPointerMove(e: PointerEvent): void {
  const current = drag
  if (!current || current.pointerId !== e.pointerId) {
    return
  }
  if (current.axis === null) {
    lockAxis(current, e)
  }
  if (current.axis !== 'x') {
    return
  }
  current.samples.push({ x: e.clientX, t: e.timeStamp })
  while (
    current.samples.length > 2
    && e.timeStamp - (current.samples[0]?.t ?? 0) > VELOCITY_WINDOW
  ) {
    current.samples.shift()
  }
  const raw = current.startProgress - (e.clientX - current.startX) / current.width
  progress.set(rubberBand(raw, count.value - 1))
}

function endDrag(e: PointerEvent, cancelled: boolean): void {
  const current = drag
  if (!current || current.pointerId !== e.pointerId) {
    return
  }
  drag = null
  delete (e.currentTarget as HTMLElement).dataset.dragging
  if (current.axis !== 'x') {
    return
  }
  // Swallow the click this release may send. A touch swipe sends none,
  // so the flag clears on the next tick instead of eating a later tap.
  if (!cancelled) {
    suppressClick = true
    window.setTimeout(() => {
      suppressClick = false
    }, 0)
  }
  const first = current.samples[0] ?? { x: e.clientX, t: e.timeStamp }
  // px per ms; negative is a swipe towards the next tab.
  const vx = (e.clientX - first.x) / Math.max(e.timeStamp - first.t, 1)
  const p = progress.get()
  let next = Math.round(p)
  if (!cancelled && Math.abs(vx) > SWIPE_VELOCITY) {
    next = vx < 0 ? Math.floor(p) + 1 : Math.ceil(p) - 1
  }
  // The spring starts at the finger's speed, so the hand-off is seamless.
  select(next, { velocity: (-vx * 1000) / current.width })
}

function onClickCapture(e: MouseEvent): void {
  if (suppressClick) {
    suppressClick = false
    e.preventDefault()
    e.stopPropagation()
  }
}

function tabId(i: number): string {
  return `${baseId}-tab-${i}`
}

function panelId(i: number): string {
  return `${baseId}-panel-${i}`
}
</script>

<template>
  <div :class="cn('flex w-full max-w-md flex-col gap-3', props.class)">
    <div class="flex justify-center">
      <div
        ref="tablist"
        :aria-label="label"
        class="relative inline-flex max-w-full rounded-full bg-zinc-100 p-1 dark:bg-zinc-900"
        role="tablist"
      >
        <button
          v-for="(item, i) in items"
          :id="tabId(i)"
          :key="item.id"
          :ref="(el) => { tabRefs[i] = el as HTMLButtonElement | null }"
          :aria-controls="panelId(i)"
          :aria-selected="i === selected"
          :class="cn(
            'relative flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium text-sm',
            'text-zinc-600 transition-colors duration-150 ease-out hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100',
            'outline-none focus-visible:outline-2 focus-visible:outline-zinc-400 focus-visible:outline-offset-2',
          )"
          role="tab"
          :tabindex="i === selected ? 0 : -1"
          type="button"
          @click="select(i)"
          @keydown="handleKeyDown($event, i)"
        >
          <component :is="item.icon" v-if="item.icon" aria-hidden="true" class="size-4" />
          <span class="whitespace-nowrap">{{ item.title }}</span>
        </button>
        <!--
          The same labels in the active color, clipped to the indicator,
          so each label is exactly right at every point of the slide with
          no color tween.
        -->
        <div
          ref="overlay"
          v-initial-style="{ clipPath: 'inset(0 100% 0 0)' }"
          aria-hidden="true"
          :class="cn(
            'pointer-events-none absolute inset-0 flex p-1',
            activeColor,
          )"
        >
          <span
            v-for="item in items"
            :key="item.id"
            :class="cn(
              'flex shrink-0 items-center gap-1.5 px-3.5 py-1.5 font-medium text-sm',
              activeTextColor,
            )"
          >
            <component :is="item.icon" v-if="item.icon" class="size-4" />
            <span class="whitespace-nowrap">{{ item.title }}</span>
          </span>
        </div>
      </div>
    </div>

    <!-- The click handler only swallows the click a swipe releases on; the tabs carry the keyboard behaviour. -->
    <!-- eslint-disable-next-line vue-a11y/click-events-have-key-events, vue-a11y/no-static-element-interactions -->
    <div
      class="relative touch-pan-y select-none overflow-hidden rounded-2xl border border-zinc-200 bg-white data-dragging:cursor-grabbing dark:border-zinc-800 dark:bg-zinc-950"
      @click.capture="onClickCapture"
      @lostpointercapture="endDrag($event, false)"
      @pointercancel="endDrag($event, true)"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="endDrag($event, false)"
    >
      <div
        ref="track"
        v-initial-style="{ transform: `translate3d(${(-initial * 100) / count}%, 0, 0)` }"
        class="flex will-change-transform"
        :style="{ width: `${count * 100}%` }"
      >
        <div
          v-for="(item, i) in items"
          :id="panelId(i)"
          :key="item.id"
          :ref="(el) => { panelRefs[i] = el as HTMLDivElement | null }"
          v-initial-style="{ opacity: String(i === initial ? 1 : NEIGHBOUR_OPACITY) }"
          :aria-labelledby="tabId(i)"
          class="min-h-[220px] p-5 outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-inset"
          :inert="i !== selected ? true : undefined"
          role="tabpanel"
          :style="{ width: `${100 / count}%` }"
          :tabindex="i === selected ? 0 : -1"
        >
          <TabContent :node="item.content" />
        </div>
      </div>
    </div>
  </div>
</template>
