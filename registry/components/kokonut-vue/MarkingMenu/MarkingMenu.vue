<!--
  Marking Menu: a radial menu you hold to open or flick to pick blind. Press and hold (or right click) opens a ring of up to eight items; the direction of the drag picks one.
  Ported from Kokonut UI's marking-menu (https://kokonutui.com/docs/navigation/marking-menu, MIT).
-->
<script setup lang="ts">
import type { AnimationPlaybackControls } from 'motion-v'
import type { ComponentPublicInstance, HTMLAttributes } from 'vue'
import type { Flash, Gesture, MarkingMenuItem, Mode, OpenMenu } from './marking'
import { House } from '@lucide/vue'
import { animate, AnimatePresence, motion, useMotionValue } from 'motion-v'
import { computed, nextTick, onBeforeUnmount, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_ITEMS } from './defaults'
import {
  DEAD_ZONE,
  DISC,
  EASE_OUT,
  FLICK,
  haptic,
  HOLD_MS,
  HUB,
  LEAN,
  MOVE_KEYS,
  pick,
  RING,
  round,
  sectorPath,
  TRAIL_MS,
} from './marking'

export interface MarkingMenuProps {
  /** Up to eight destinations, laid out clockwise from the top. */
  items?: MarkingMenuItem[]
  /** Classes for the surface the menu opens over. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<MarkingMenuProps>(), {
  items: () => DEFAULT_ITEMS,
})

const emit = defineEmits<{
  /** Called with the item picked, by menu, flick or keyboard. */
  select: [item: MarkingMenuItem]
}>()

defineSlots<{
  /** The surface the menu opens over. Defaults to a small demo page. */
  default?: () => unknown
}>()

const list = computed(() => props.items.slice(0, 8))
const count = computed(() => list.value.length)
const step = computed(() => 360 / count.value)
const menuId = useId()

const surfaceRef = useTemplateRef<HTMLDivElement>('surface')
const triggerRef = useTemplateRef<HTMLButtonElement>('trigger')
const menuRef = useTemplateRef<ComponentPublicInstance>('menu')
const aimRef = useTemplateRef<HTMLDivElement>('aim')
const trailRef = useTemplateRef<SVGPathElement>('trail')
let gesture: Gesture | null = null
const trailPoints: { x: number, y: number, t: number }[] = []
let trailFrame = 0

// Written synchronously by the pointer handlers, which must not wait for a render.
const open = shallowRef<OpenMenu | null>(null)
const selected = shallowRef(-1)
const current = shallowRef<MarkingMenuItem | undefined>(list.value[0])
const flash = shallowRef<Flash | null>(null)

// The highlight swings round to the picked slice on a spring, always the
// short way.
const wedge = useMotionValue(0)

watch([selected, step], ([index, size], _old, onCleanup) => {
  if (index < 0) {
    return
  }
  const from = wedge.get()
  const to = index * size
  const delta = ((((to - from) % 360) + 540) % 360) - 180
  const controls: AnimationPlaybackControls = animate(wedge, from + delta, {
    type: 'spring',
    stiffness: 520,
    damping: 36,
  })
  onCleanup(() => controls.stop())
}, { flush: 'post' })

function local(event: { clientX: number, clientY: number }): { x: number, y: number } {
  const rect = surfaceRef.value?.getBoundingClientRect()
  return {
    x: event.clientX - (rect?.left ?? 0),
    y: event.clientY - (rect?.top ?? 0),
  }
}

/** Where to draw the disc so it stays inside the surface. */
function place(x: number, y: number): { x: number, y: number } {
  const rect = surfaceRef.value?.getBoundingClientRect()
  const w = rect?.width ?? 0
  const h = rect?.height ?? 0
  const pad = DISC + 8
  return {
    x: w > pad * 2 ? Math.min(Math.max(x, pad), w - pad) : w / 2,
    y: h > pad * 2 ? Math.min(Math.max(y, pad), h - pad) : h / 2,
  }
}

function select(index: number): void {
  if (index !== selected.value) {
    selected.value = index
    if (index >= 0) {
      haptic()
    }
  }
}

/** Point the aim tick at the pointer and pick the slice it is in. */
function aim(x: number, y: number): void {
  const menu = open.value
  if (!menu) {
    return
  }
  const dx = x - menu.x
  const dy = y - menu.y
  const tick = aimRef.value
  if (tick) {
    const away = Math.hypot(dx, dy) >= DEAD_ZONE
    tick.style.opacity = away ? '1' : '0'
    tick.style.transform = `rotate(${Math.atan2(dy, dx) + Math.PI / 2}rad)`
  }
  select(pick(dx, dy, count.value))
}

function close(): void {
  const menu = open.value
  open.value = null
  select(-1)
  if (menu?.fromKeyboard) {
    triggerRef.value?.focus()
  }
}

function commit(index: number, at?: { x: number, y: number }): void {
  const item = list.value[index]
  if (item) {
    current.value = item
    emit('select', item)
    if (at) {
      flash.value = { item, ...at, key: performance.now() }
    }
  }
  close()
}

function show(x: number, y: number, mode: Mode, fromKeyboard = false): void {
  const at = place(x, y)
  open.value = { ...at, mode, fromKeyboard }
  select(fromKeyboard ? 0 : -1)
}

// The stroke the pointer leaves while pressed, eaten from its tail.
function drawTrail(): void {
  trailFrame = 0
  const now = performance.now()
  const points = trailPoints
  while (points.length > 0 && now - points[0]!.t > TRAIL_MS) {
    points.shift()
  }
  const path = trailRef.value
  if (path) {
    path.setAttribute(
      'd',
      points
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${round(p.x)} ${round(p.y)}`)
        .join(''),
    )
  }
  if (points.length > 0) {
    trailFrame = requestAnimationFrame(drawTrail)
  }
}

function addTrail(x: number, y: number): void {
  trailPoints.push({ x, y, t: performance.now() })
  if (!trailFrame) {
    trailFrame = requestAnimationFrame(drawTrail)
  }
}

onBeforeUnmount(() => {
  cancelAnimationFrame(trailFrame)
  window.clearTimeout(gesture?.timer)
})

function onPointerDown(event: PointerEvent): void {
  if (event.button !== 0 || gesture) {
    return
  }
  if ((event.target as HTMLElement).closest('[data-marking-trigger]')) {
    return
  }
  const p = local(event)
  const menu = open.value
  if (menu?.mode === 'sticky') {
    // A sticky menu (right click, keyboard) is picked with a click.
    aim(p.x, p.y)
    commit(selected.value)
    return
  }
  event.preventDefault()
  const surface = event.currentTarget as HTMLElement
  surface.setPointerCapture(event.pointerId)
  const next: Gesture = {
    id: event.pointerId,
    x: p.x,
    y: p.y,
    stage: 'pending',
    timer: window.setTimeout(() => {
      if (gesture === next && next.stage === 'pending') {
        next.stage = 'menu'
        show(next.x, next.y, 'press')
      }
    }, HOLD_MS),
  }
  gesture = next
  addTrail(p.x, p.y)
}

function onPointerMove(event: PointerEvent): void {
  const p = local(event)
  const active = gesture
  if (!active) {
    if (open.value?.mode === 'sticky') {
      aim(p.x, p.y)
    }
    return
  }
  if (event.pointerId !== active.id) {
    return
  }
  addTrail(p.x, p.y)
  if (
    active.stage === 'pending'
    && Math.hypot(p.x - active.x, p.y - active.y) > FLICK
  ) {
    // Moving off before the menu shows: an expert stroke. No menu, the
    // direction alone decides.
    window.clearTimeout(active.timer)
    active.stage = 'flick'
  }
  if (active.stage === 'menu') {
    aim(p.x, p.y)
  }
}

function onPointerUp(event: PointerEvent): void {
  const active = gesture
  if (!active || event.pointerId !== active.id) {
    return
  }
  gesture = null
  window.clearTimeout(active.timer)
  const p = local(event)
  if (active.stage === 'menu') {
    aim(p.x, p.y)
    commit(selected.value)
  }
  else if (active.stage === 'flick') {
    commit(pick(p.x - active.x, p.y - active.y, count.value), p)
  }
}

function onPointerCancel(event: PointerEvent): void {
  const active = gesture
  if (active && event.pointerId === active.id) {
    window.clearTimeout(active.timer)
    gesture = null
    close()
  }
}

function onContextMenu(event: MouseEvent): void {
  event.preventDefault()
  const active = gesture
  if (active) {
    window.clearTimeout(active.timer)
    gesture = null
  }
  const p = local(event)
  show(p.x, p.y, 'sticky')
}

function openFromKeyboard(): void {
  const rect = surfaceRef.value?.getBoundingClientRect()
  show((rect?.width ?? 0) / 2, (rect?.height ?? 0) / 2, 'sticky', true)
}

watch(open, async (menu) => {
  if (menu?.fromKeyboard) {
    await nextTick()
    const el = menuRef.value?.$el as HTMLElement | undefined
    el?.focus()
  }
}, { flush: 'post' })

function onMenuKeyDown(event: KeyboardEvent): void {
  const index = selected.value
  const move = MOVE_KEYS[event.key]
  const digit = Number.parseInt(event.key, 10)
  if (move) {
    event.preventDefault()
    // From nothing picked, the first step lands on the top item.
    let from = index
    if (index < 0) {
      from = move > 0 ? -1 : 1
    }
    select((from + move + count.value) % count.value)
  }
  else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    commit(index)
  }
  else if (event.key === 'Escape' || event.key === 'Tab') {
    close()
  }
  else if (digit >= 1 && digit <= count.value) {
    event.preventDefault()
    commit(digit - 1)
  }
}

const active = computed(() => (selected.value >= 0 ? list.value[selected.value] : undefined))
</script>

<template>
  <!-- A gesture surface; the Menu button is its keyboard path. -->
  <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
  <div
    ref="surface"
    :class="cn(
      'relative h-[440px] w-full touch-none select-none overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
      open ? 'cursor-default' : 'cursor-crosshair',
      props.class,
    )"
    @contextmenu="onContextMenu"
    @pointercancel="onPointerCancel"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
  >
    <slot v-if="$slots.default" />
    <div v-else class="pointer-events-none absolute inset-0 flex flex-col p-5">
      <div class="flex items-center gap-2.5">
        <span class="flex size-8 items-center justify-center rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <component :is="current?.icon ?? House" class="size-4" :stroke-width="1.75" />
        </span>
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.span
            :key="current?.id"
            :animate="{ opacity: 1, filter: 'blur(0px)' }"
            class="font-medium text-sm"
            :exit="{ opacity: 0, filter: 'blur(2px)' }"
            :initial="{ opacity: 0, filter: 'blur(2px)' }"
            :transition="{ duration: 0.18, ease: EASE_OUT }"
          >
            {{ current?.label }}
          </motion.span>
        </AnimatePresence>
      </div>
      <div class="flex flex-1 flex-col items-center justify-center gap-1.5 text-center">
        <p class="text-sm text-zinc-500 dark:text-zinc-400">
          Press and hold anywhere, or flick
        </p>
        <p class="text-xs text-zinc-500 dark:text-zinc-400">
          Right click opens it too
        </p>
      </div>
    </div>

    <svg
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 h-full w-full text-zinc-400 dark:text-zinc-600"
    >
      <path
        ref="trail"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="2"
      />
    </svg>

    <button
      ref="trigger"
      :aria-controls="open ? menuId : undefined"
      :aria-expanded="Boolean(open)"
      aria-haspopup="menu"
      class="absolute top-4 right-4 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-xs text-zinc-600 transition-colors duration-150 ease-out hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-zinc-400 focus-visible:outline-offset-2 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
      data-marking-trigger=""
      type="button"
      @click="openFromKeyboard"
    >
      Menu
    </button>

    <AnimatePresence>
      <motion.div
        v-if="open"
        :id="menuId"
        key="menu"
        ref="menu"
        :animate="{ opacity: 1, scale: 1 }"
        :aria-activedescendant="active ? `${menuId}-${active.id}` : undefined"
        aria-label="Go to"
        class="absolute outline-none"
        :exit="{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }"
        :initial="{ opacity: 0, scale: 0.94 }"
        role="menu"
        :style="{
          left: `${open.x - DISC}px`,
          top: `${open.y - DISC}px`,
          width: `${DISC * 2}px`,
          height: `${DISC * 2}px`,
        }"
        tabindex="-1"
        :transition="{ duration: 0.16, ease: EASE_OUT }"
        @keydown="onMenuKeyDown"
      >
        <div class="absolute inset-0 rounded-full border border-zinc-200 bg-white shadow-[0_8px_30px_rgb(0_0_0/0.08)] dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-[0_8px_30px_rgb(0_0_0/0.5)]" />
        <motion.div
          :animate="{ opacity: selected >= 0 ? 1 : 0 }"
          aria-hidden="true"
          class="absolute inset-0"
          :initial="{ opacity: 0 }"
          :style="{ rotate: wedge }"
          :transition="{ duration: 0.12 }"
        >
          <svg
            aria-hidden="true"
            class="overflow-visible"
            :height="DISC * 2"
            :viewBox="`${-DISC} ${-DISC} ${DISC * 2} ${DISC * 2}`"
            :width="DISC * 2"
          >
            <path
              class="fill-zinc-100 dark:fill-zinc-800"
              :d="sectorPath(step)"
            />
          </svg>
        </motion.div>

        <motion.div
          v-for="(item, index) in list"
          :id="`${menuId}-${item.id}`"
          :key="item.id"
          :animate="{
            opacity: 1,
            x: round(Math.cos(((index * step - 90) * Math.PI) / 180) * (RING + (index === selected ? LEAN : 0))),
            y: round(Math.sin(((index * step - 90) * Math.PI) / 180) * (RING + (index === selected ? LEAN : 0))),
          }"
          :aria-label="item.label"
          :class="cn(
            'absolute top-1/2 left-1/2 -mt-5 -ml-5 flex size-10 items-center justify-center rounded-full transition-colors duration-150 ease-out',
            index === selected
              ? 'text-zinc-900 dark:text-white'
              : 'text-zinc-500',
          )"
          :initial="{
            opacity: 0,
            x: round(Math.cos(((index * step - 90) * Math.PI) / 180) * RING * 0.55),
            y: round(Math.sin(((index * step - 90) * Math.PI) / 180) * RING * 0.55),
          }"
          role="menuitem"
          :transition="{
            type: 'spring',
            stiffness: 600,
            damping: 34,
            delay: open.mode === 'press' ? index * 0.015 : 0,
          }"
        >
          <component :is="item.icon" class="size-[18px]" :stroke-width="1.75" />
        </motion.div>

        <!-- The hub names the slice; the tick on its rim follows the
             pointer exactly, while the highlight springs after it. -->
        <div
          class="absolute top-1/2 left-1/2 flex items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950"
          :style="{
            width: `${HUB * 2}px`,
            height: `${HUB * 2}px`,
            marginLeft: `${-HUB}px`,
            marginTop: `${-HUB}px`,
          }"
        >
          <div
            ref="aim"
            class="absolute inset-0 opacity-0 transition-opacity duration-100"
          >
            <span class="absolute top-[3px] left-1/2 size-1 -translate-x-1/2 rounded-full bg-zinc-900 dark:bg-zinc-100" />
          </div>
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.span
              :key="active?.id ?? 'none'"
              :animate="{ opacity: 1, filter: 'blur(0px)' }"
              class="font-medium text-[11px] text-zinc-600 dark:text-zinc-300"
              :exit="{ opacity: 0, filter: 'blur(2px)' }"
              :initial="{ opacity: 0, filter: 'blur(2px)' }"
              :transition="{ duration: 0.12, ease: EASE_OUT }"
            >
              {{ active?.label ?? '' }}
            </motion.span>
          </AnimatePresence>
        </div>
      </motion.div>
    </AnimatePresence>

    <!-- After a flick, the pick shows briefly where the stroke ended, so
         the hand learns the direction without ever seeing the menu. -->
    <AnimatePresence>
      <motion.div
        v-if="flash"
        :key="flash.key"
        :animate="{ opacity: [0, 1, 1, 0], y: [4, 0, 0, -4] as number[] }"
        class="pointer-events-none absolute flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-2.5 py-1 font-medium text-xs shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        :style="{ left: `${flash.x + 12}px`, top: `${flash.y - 32}px` }"
        :transition="{ duration: 0.9, times: [0, 0.15, 0.7, 1] }"
        @animation-complete="flash = null"
      >
        <component :is="flash.item.icon" class="size-3.5" :stroke-width="1.75" />
        {{ flash.item.label }}
      </motion.div>
    </AnimatePresence>
  </div>
</template>
