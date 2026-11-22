<!--
  Toolbar (Tool Dock): a tool dock in the style of Figma or tldraw. One plate slides between tools, the dock can be thrown to any edge of its canvas, and it turns vertical on the sides.
  Ported from Kokonut UI's toolbar (https://kokonutui.com/docs/navigation/toolbar, MIT).
-->
<script setup lang="ts">
import type { AnimationPlaybackControls } from 'motion-v'
import type { ComponentPublicInstance, HTMLAttributes } from 'vue'
import type { DockEdge, DockTool, DragState } from './dock'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_TOOLS } from './defaults'
import {
  clamp,
  DOCK_SPRING,
  DOCK_TWEEN,
  dockTransform,
  edgeTarget,
  flatten,
  INSTANT,
  isTyping,
  isVertical,
  nearestEdge,
  NEXT_EDGE,
  PLATE_SPRING,
  PROJECTION,
  REFLOW_SPRING,
  reflowStart,
  releaseVelocity,
  RESTING,
  rovingStep,
} from './dock'
import DockGrip from './DockGrip.vue'
import DotGrid from './DotGrid.vue'
import TipBubble from './TipBubble.vue'
import ToolSlot from './ToolSlot.vue'
import { useTooltipGroup } from './useTooltipGroup'

export interface ToolbarProps {
  tools?: DockTool[]
  /** The active tool id, for a controlled dock. */
  value?: string
  defaultValue?: string
  /** The edge of the canvas the dock starts on. */
  defaultEdge?: DockEdge
  /**
   * When single-key shortcuts work. `scoped` (default) listens only while
   * focus is inside the canvas, or the pointer is over it and nothing else
   * has focus; `global` always listens. Never while typing.
   */
  shortcuts?: 'scoped' | 'global' | 'off'
  /** Accessible name for the toolbar. */
  ariaLabel?: string
  /** Classes for the canvas, the box the dock lives in. */
  class?: HTMLAttributes['class']
  /** Classes for the dock itself. */
  dockClassName?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<ToolbarProps>(), {
  tools: () => DEFAULT_TOOLS,
  value: undefined,
  defaultValue: undefined,
  defaultEdge: 'bottom',
  shortcuts: 'scoped',
  ariaLabel: 'Tools',
})

const emit = defineEmits<{
  /** Called with the tool id whenever a different tool is picked. */
  'valueChange': [toolId: string]
  /** Same as `valueChange`, so `v-model:value` works. */
  'update:value': [toolId: string]
  /** Called with the edge whenever the dock moves to another edge. */
  'edgeChange': [edge: DockEdge]
}>()

defineSlots<{
  /** Canvas content drawn behind the dock. Defaults to a dot grid. */
  default?: () => unknown
}>()

const uid = useId()
const reducedState = useReducedMotion()
const reduced = computed(() => reducedState.value ?? false)
const flat = computed(() => flatten(props.tools))
const innerValue = ref(props.defaultValue ?? flat.value.leaves[0]?.id ?? '')
const current = computed(() => props.value ?? innerValue.value)
const choices = ref<Record<string, string>>({})
const jump = ref(false)
const edge = ref<DockEdge>(props.defaultEdge)
const measured = ref(false)
const dragging = ref(false)
const flyout = ref<{ id: string, byKey: boolean } | null>(null)
const focusIndex = ref((() => {
  const top = flat.value.parentOf.get(current.value) ?? current.value
  return Math.max(0, props.tools.findIndex(t => t.id === top)) + 1
})())
const vertical = computed(() => isVertical(edge.value))

const stageRef = useTemplateRef<HTMLDivElement>('stage')
const dockRef = useTemplateRef<ComponentPublicInstance>('dock')
const toolbarRef = useTemplateRef<ComponentPublicInstance>('toolbar')
let hover = false
let drag: DragState | null = null
let anims: AnimationPlaybackControls[] = []
let pendingVelocity = { x: 0, y: 0 }
/** The dock's size before it changed edge, to reflow from. */
let fromSize: { w: number, h: number } | null = null
let resizeObserver: ResizeObserver | undefined

function dockEl(): HTMLElement | null {
  return (dockRef.value?.$el as HTMLElement | undefined) ?? null
}

function toolbarEl(): HTMLElement | null {
  return (toolbarRef.value?.$el as HTMLElement | undefined) ?? null
}

const cx = useMotionValue(0)
const cy = useMotionValue(0)
/** Canvas and dock sizes; the drawn position never leaves the canvas. */
let bounds = { W: 0, H: 0, w: 0, h: 0 }
const transform = useTransform([cx, cy], ([x, y]: number[]) => {
  const b = bounds
  return dockTransform(
    clamp(x ?? 0, b.w / 2, b.W - b.w / 2),
    clamp(y ?? 0, b.h / 2, b.H - b.h / 2),
  )
})

const { tip, hint } = useTooltipGroup(dockEl, () => edge.value, () => drag !== null)

// ---- Selection ----
function select(id: string, viaKey: boolean): void {
  jump.value = viaKey
  innerValue.value = id
  const parent = flat.value.parentOf.get(id)
  if (parent)
    choices.value = { ...choices.value, [parent]: id }
  if (id !== current.value) {
    emit('valueChange', id)
    emit('update:value', id)
  }
}

const shortcutMap = computed(() => {
  const map = new Map<string, string>()
  for (const leaf of flat.value.leaves) {
    if (leaf.shortcut)
      map.set(leaf.shortcut.toLowerCase(), leaf.id)
  }
  return map
})

// Single-key shortcuts. Keyboard actions never animate.
function onWindowKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    flyout.value = null
    return
  }
  if (
    props.shortcuts === 'off'
    || e.metaKey
    || e.ctrlKey
    || e.altKey
    || e.repeat
    || e.defaultPrevented
    || isTyping(e)
  ) {
    return
  }
  // Scoped: focus is in the stage, or the pointer is over it while
  // nothing else on the page holds focus.
  const focused = document.activeElement
  const idle = !focused || focused === document.body
  const inside = Boolean(stageRef.value?.contains(focused)) || (hover && idle)
  const id = shortcutMap.value.get(e.key.toLowerCase())
  if (id && (props.shortcuts === 'global' || inside)) {
    e.preventDefault()
    select(id, true)
  }
}

function onStageEnter(e: PointerEvent): void {
  hover = e.pointerType !== 'touch'
}

function onStageLeave(): void {
  hover = false
}

// Close the flyout on a press outside its slot.
watch(flyout, (open, _prev, onCleanup) => {
  if (!open)
    return
  const onDown = (e: PointerEvent): void => {
    const slot = e.target instanceof Element ? e.target.closest('[data-slot]') : null
    if (slot?.getAttribute('data-slot') !== open.id)
      flyout.value = null
  }
  document.addEventListener('pointerdown', onDown)
  onCleanup(() => document.removeEventListener('pointerdown', onDown))
}, { flush: 'post' })

// ---- Docking ----
function stopAnims(): void {
  for (const a of anims)
    a.stop()
  anims = []
}

/** Moves the dock to its edge: springing with `velocity` (px/s), or at once. */
function settle(velocity: { x: number, y: number } | null): void {
  const stage = stageRef.value
  const dock = dockEl()
  if (!(stage && dock))
    return
  const size = { w: dock.offsetWidth, h: dock.offsetHeight }
  const W = stage.clientWidth
  const H = stage.clientHeight
  bounds = { W, H, ...size }
  const edgeNow = edge.value
  const target = edgeTarget(edgeNow, W, H, size.w, size.h)
  stopAnims()
  if (!velocity) {
    cx.set(target.x)
    cy.set(target.y)
    return
  }
  const from = fromSize
  fromSize = null
  if (from && (from.w !== size.w || from.h !== size.h)) {
    // Turned: keep the side facing the wall where it was, and write the
    // transform now so the layout animation measures the new box there.
    const start = reflowStart(edgeNow, cx.get(), cy.get(), from, size, W, H)
    cx.set(start.x)
    cy.set(start.y)
    dock.style.transform = dockTransform(start.x, start.y)
  }
  const opts = reduced.value ? DOCK_TWEEN : DOCK_SPRING
  anims = [
    animate(cx, target.x, { ...opts, velocity: velocity.x }),
    animate(cy, target.y, { ...opts, velocity: velocity.y }),
  ]
}

// Runs after the dock re-renders for its new edge, so a dock that turned
// vertical is measured at its new size before it springs there.
watch(edge, () => {
  settle(pendingVelocity)
  pendingVelocity = { x: 0, y: 0 }
}, { flush: 'post' })

onMounted(() => {
  settle(null)
  measured.value = true
  window.addEventListener('keydown', onWindowKey)
  const stage = stageRef.value
  if (!stage)
    return
  resizeObserver = new ResizeObserver(() => {
    if (!drag)
      settle(null)
  })
  resizeObserver.observe(stage)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onWindowKey)
  resizeObserver?.disconnect()
  stopAnims()
})

function dockTo(next: DockEdge, velocity: { x: number, y: number }): void {
  if (next === edge.value) {
    settle(velocity)
    return
  }
  pendingVelocity = velocity
  const dock = dockEl()
  fromSize = dock ? { w: dock.offsetWidth, h: dock.offsetHeight } : null
  jump.value = false
  edge.value = next
  emit('edgeChange', next)
}

function onGripDown(e: PointerEvent): void {
  const stage = stageRef.value
  if (e.button !== 0 || !stage)
    return
  e.preventDefault()
  const handle = e.currentTarget as HTMLElement
  handle.setPointerCapture(e.pointerId)
  stopAnims()
  const r = stage.getBoundingClientRect()
  // Pick up the dock where it is drawn, even mid-bounce against a wall.
  const b = bounds
  const x = clamp(cx.get(), b.w / 2, b.W - b.w / 2)
  const y = clamp(cy.get(), b.h / 2, b.H - b.h / 2)
  cx.set(x)
  cy.set(y)
  drag = {
    dx: e.clientX - r.left - x,
    dy: e.clientY - r.top - y,
    left: r.left,
    top: r.top,
    samples: [{ t: e.timeStamp, x, y, cx: x, cy: y }],
  }
  hint.hide()
  flyout.value = null
  dragging.value = true
}

function onGripMove(e: PointerEvent): void {
  const d = drag
  const stage = stageRef.value
  const dock = dockEl()
  if (!(d && stage && dock))
    return
  const hw = dock.offsetWidth / 2
  const hh = dock.offsetHeight / 2
  const x = e.clientX - d.left - d.dx
  const y = e.clientY - d.top - d.dy
  const drawnX = clamp(x, hw, stage.clientWidth - hw)
  const drawnY = clamp(y, hh, stage.clientHeight - hh)
  cx.set(drawnX)
  cy.set(drawnY)
  d.samples.push({ t: e.timeStamp, x, y, cx: drawnX, cy: drawnY })
  if (d.samples.length > 8)
    d.samples.shift()
}

// Project where the throw was headed (from the pointer, so a dock pinned
// against a wall can still be thrown along it) and dock on the nearest edge.
function onGripUp(e: PointerEvent): void {
  const d = drag
  const stage = stageRef.value
  if (!(d && stage))
    return
  drag = null
  dragging.value = false
  const v = releaseVelocity(d.samples, e.timeStamp)
  const w = stage.clientWidth
  const h = stage.clientHeight
  const from = d.samples.at(-1) ?? { x: cx.get(), y: cy.get() }
  const px = clamp(from.x + v.x * PROJECTION, 0, w)
  const py = clamp(from.y + v.y * PROJECTION, 0, h)
  dockTo(nearestEdge(px, py, w, h), { x: v.cx * 1000, y: v.cy * 1000 })
}

// ---- Roving focus ----
function dockItems(): HTMLElement[] {
  return Array.from(toolbarEl()?.querySelectorAll<HTMLElement>('[data-dock-item]') ?? [])
}

function onToolbarKeyDown(e: KeyboardEvent): void {
  const items = dockItems()
  const i = items.indexOf(e.target as HTMLElement)
  if (i === -1)
    return
  const to = rovingStep(e.key, vertical.value, i, items.length)
  if (to !== -1) {
    e.preventDefault()
    items[to]?.focus()
  }
}

function onToolbarFocus(e: FocusEvent): void {
  const i = dockItems().indexOf(e.target as HTMLElement)
  if (i !== -1)
    focusIndex.value = i
}

function onFlyout(id: string | null, byKey = false): void {
  hint.hide()
  flyout.value = id ? { id, byKey } : null
}

const activeLeaf = computed(() => flat.value.leaves.find(l => l.id === current.value))
const plateTransition = computed(() => (jump.value || reduced.value ? INSTANT : PLATE_SPRING))
const reflow = computed(() => (reduced.value ? INSTANT : REFLOW_SPRING))
</script>

<template>
  <div
    ref="stage"
    :class="cn(
      'relative h-[360px] w-full overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950',
      props.class,
    )"
    :data-tool="current"
    :style="{ cursor: dragging ? 'grabbing' : activeLeaf?.cursor }"
    @pointerenter="onStageEnter"
    @pointerleave="onStageLeave"
  >
    <slot v-if="$slots.default" />
    <DotGrid v-else />
    <motion.div
      ref="dock"
      :class="cn(
        'absolute z-10 cursor-auto',
        measured ? 'top-0 left-0' : RESTING[edge],
      )"
      :data-edge="edge"
      :style="measured ? { transform } : undefined"
    >
      <motion.div
        ref="toolbar"
        :aria-label="ariaLabel"
        :aria-orientation="vertical ? 'vertical' : 'horizontal'"
        :class="cn(
          'flex items-center gap-0.5 border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900',
          'transition-shadow duration-200 ease-out',
          vertical && 'flex-col',
          dragging
            ? 'shadow-[0_12px_32px_-8px_rgb(0_0_0/0.25)]'
            : 'shadow-[0_4px_16px_-6px_rgb(0_0_0/0.15)]',
          jump && '[&_*]:transition-none',
          dockClassName,
        )"
        layout
        :layout-dependency="vertical"
        role="toolbar"
        :style="{ borderRadius: 14 }"
        :transition="reflow"
        @focusin="onToolbarFocus"
        @keydown="onToolbarKeyDown"
      >
        <DockGrip
          :dragging="dragging"
          :hint="hint"
          :reflow="reflow"
          :tabbable="focusIndex === 0"
          :vertical="vertical"
          @down="onGripDown"
          @move="onGripMove"
          @next-edge="dockTo(NEXT_EDGE[edge], { x: 0, y: 0 })"
          @up="onGripUp"
        />
        <ToolSlot
          v-for="(tool, index) in tools"
          :key="tool.id"
          :choice="choices[tool.id]"
          :current="current"
          :edge="edge"
          :flyout="{
            open: flyout?.id === tool.id,
            byKey: flyout?.id === tool.id && flyout.byKey,
          }"
          :hint="hint"
          :plate-id="`${uid}-plate`"
          :plate-transition="plateTransition"
          :reduced="reduced"
          :reflow="reflow"
          :tabbable="focusIndex === index + 1"
          :tool="tool"
          @flyout="onFlyout"
          @pick="select($event, false)"
        />
      </motion.div>

      <TipBubble v-if="tip" :edge="edge" :reduced="reduced" :tip="tip" />
    </motion.div>
  </div>
</template>
