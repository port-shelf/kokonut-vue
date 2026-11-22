<!--
  Activity Terrain: a contribution heatmap that tilts up into a 3D terrain you can turn, drawn on a canvas.
  Ported from Kokonut UI's activity-terrain (https://kokonutui.com/docs/cards/activity-terrain, MIT).
-->
<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { Cell, Palette, Pose } from './terrain'
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEFAULT_DATA } from './defaults'
import { buildCells, BUMP, BUMP_DAMPING, BUMP_STIFFNESS, clamp, DAYS, DEG, DRAG_PITCH, DRAG_YAW, easeOutBack, EDGE_STIFFNESS, formatDay, formatMonth, inside, LABELS, MAX_HEIGHT, PADDING, PITCH_DAMPING, PITCH_LIMIT, PITCH_STIFFNESS, PITCH_TERRAIN, polygon, project, readPalette, REST_EPSILON, rubber, shade, SPIN_HALF_LIFE, SPIN_IN, visibleFaces, WAVE, YAW_LIMIT, YAW_TERRAIN } from './terrain'

export interface ActivityTerrainProps {
  /** Count per day, oldest first. */
  data?: number[]
  /** The day of the last value, as YYYY-MM-DD. */
  endDate?: string
  title?: string
  /** Start in the flat, heatmap view. */
  defaultFlat?: boolean
  /** Extra classes merged onto the root element. */
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<ActivityTerrainProps>(), {
  data: () => DEFAULT_DATA,
  endDate: '2026-10-11',
  title: 'Activity',
  defaultFlat: false,
})

interface Drag {
  id: number
  x: number
  y: number
  yaw: number
  pitch: number
  moved: boolean
  samples: { t: number, x: number, y: number }[]
}

const cells = computed(() => buildCells(props.data, props.endDate))
const weeks = computed(() => (cells.value.at(-1)?.col ?? 0) + 1)
const total = computed(() => props.data.reduce((sum, n) => sum + n, 0))
const flat = shallowRef(props.defaultFlat)
const active = shallowRef<Cell | null>(null)
const dragging = shallowRef(false)

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let palette: Palette | null = null
const s = {
  yaw: 0,
  yawSpeed: 0,
  // The intro tilts it up from flat once it's on screen.
  pitch: 0,
  pitchSpeed: 0,
  pitchTarget: props.defaultFlat ? 0 : PITCH_TERRAIN,
  bumps: new Float64Array(cells.value.length),
  bumpSpeeds: new Float64Array(cells.value.length),
  hovered: -1,
  origin: { col: 0, row: 3 },
  width: 0,
  height: 0,
  dpr: 1,
  drag: null as Drag | null,
  raf: 0,
  last: 0,
  visible: false,
  started: false,
  reduceMotion: false,
}

// The columns' bump springs follow the number of days.
watch(cells, (list) => {
  if (s.bumps.length !== list.length) {
    s.bumps = new Float64Array(list.length)
    s.bumpSpeeds = new Float64Array(list.length)
  }
})

// How tall each column stands right now: the rise travels as a wave out
// from the origin, and each column overshoots a touch as it lands.
function columnHeight(cell: Cell, lift: number): number {
  const span = Math.hypot(weeks.value, DAYS) || 1
  const d = Math.hypot(cell.col - s.origin.col, cell.row - s.origin.row) / span
  const local = clamp(lift * (1 + WAVE) - d * WAVE, 0, 1)
  return cell.height * easeOutBack(local) + s.bumps[cell.index]
}

function pose(): Pose & { lift: number } {
  const lift = clamp(s.pitch / PITCH_TERRAIN, 0, 1.2)
  // Fit the whole board, at its current turn and tilt, into the canvas.
  const w = weeks.value
  const corners = [
    [0, 0],
    [w, 0],
    [0, DAYS],
    [w, DAYS],
  ]
  const probe: Pose = { yaw: s.yaw, pitch: s.pitch, scale: 1, cx: 0, cy: 0 }
  let minX = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  for (const [x, z] of corners) {
    for (const y of [0, MAX_HEIGHT * Math.min(lift, 1)]) {
      const [px, py] = project(probe, x - w / 2, y, z - DAYS / 2)
      minX = Math.min(minX, px)
      maxX = Math.max(maxX, px)
      minY = Math.min(minY, py)
      maxY = Math.max(maxY, py)
    }
  }
  const scale = Math.min(
    (s.width - PADDING * 2) / (maxX - minX),
    (s.height - PADDING * 2) / (maxY - minY),
  )
  return {
    yaw: s.yaw,
    pitch: s.pitch,
    scale,
    cx: s.width / 2 - ((minX + maxX) / 2) * scale,
    cy: s.height / 2 - ((minY + maxY) / 2) * scale + 6,
    lift,
  }
}

// Back to front: the further a column's base, the earlier it's drawn.
function ordered(p: Pose): Cell[] {
  const sin = Math.sin(p.yaw)
  const cos = Math.cos(p.yaw)
  const depth = (c: Cell): number =>
    (c.col + 0.5 - weeks.value / 2) * sin + (c.row + 0.5 - DAYS / 2) * cos
  return [...cells.value].sort((a, b) => depth(a) - depth(b))
}

function drawLabels(ctx: CanvasRenderingContext2D, p: Pose, lift: number, colors: Palette): void {
  // Labels lie on the ground, so they'd hide behind the columns; they
  // fade out as the terrain rises, and the readout names each day.
  const alpha = clamp(1 - lift * 1.6, 0, 1)
  if (alpha === 0)
    return
  const list = cells.value
  const w = weeks.value
  ctx.globalAlpha = alpha
  ctx.fillStyle = colors.text
  ctx.font = `11px ${colors.font}`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  let month = -1
  for (const cell of list) {
    if (cell.row !== 0 && cell.index !== 0)
      continue
    const m = cell.date.getUTCMonth()
    if (m !== month && cell.col < w - 1) {
      month = m
      const [x, y] = project(p, cell.col - w / 2, 0, -0.75 - DAYS / 2)
      ctx.fillText(formatMonth(cell.date), x, y)
    }
  }
  ctx.textAlign = 'right'
  for (let row = 0; row < DAYS; row++) {
    if (LABELS[row]) {
      const [x, y] = project(p, -0.35 - w / 2, 0, row + 0.4 - DAYS / 2)
      ctx.fillText(LABELS[row], x, y)
    }
  }
  ctx.globalAlpha = 1
}

function draw(): void {
  const el = canvas.value
  const ctx = el?.getContext('2d')
  if (!(el && ctx && s.width))
    return
  // Colours come from CSS, read once per theme rather than every frame.
  palette ??= readPalette(el)
  const colors = palette
  const p = pose()
  const w = weeks.value
  ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0)
  ctx.clearRect(0, 0, s.width, s.height)
  drawLabels(ctx, p, p.lift, colors)
  ctx.lineJoin = 'round'
  for (const cell of ordered(p)) {
    const h = columnHeight(cell, p.lift)
    const color
      = cell.index === s.hovered ? colors.accent : colors.levels[cell.level]
    for (const face of visibleFaces(p, cell.col - w / 2, cell.row - DAYS / 2, h)) {
      polygon(ctx, face.points)
      const fill = shade(color, face.tone)
      ctx.fillStyle = fill
      ctx.fill()
      // A hairline in the same colour closes the seams between faces.
      ctx.strokeStyle = fill
      ctx.lineWidth = 0.6
      ctx.stroke()
    }
  }
}

function hitTest(x: number, y: number): Cell | null {
  const p = pose()
  const w = weeks.value
  const list = ordered(p)
  for (let i = list.length - 1; i >= 0; i--) {
    const cell = list[i]
    const h = columnHeight(cell, p.lift)
    for (const face of visibleFaces(p, cell.col - w / 2, cell.row - DAYS / 2, h)) {
      if (inside(face.points, x, y))
        return cell
    }
  }
  return null
}

function stepSprings(dt: number): number {
  let energy = 0
  if (!s.drag) {
    // Spin coasts, then the edge pulls it back in range.
    s.yawSpeed *= 0.5 ** (dt / SPIN_HALF_LIFE)
    let target = s.yaw
    if (s.pitchTarget === 0) {
      // Flat is always square on.
      target = 0
    }
    else if (s.yaw > YAW_LIMIT) {
      target = YAW_LIMIT
    }
    else if (s.yaw < -YAW_LIMIT) {
      target = -YAW_LIMIT
    }
    if (target !== s.yaw) {
      s.yawSpeed
        += ((target - s.yaw) * EDGE_STIFFNESS
          - s.yawSpeed * 2 * Math.sqrt(EDGE_STIFFNESS))
        * dt
    }
    s.yaw += s.yawSpeed * dt
    energy = Math.max(energy, Math.abs(s.yawSpeed), Math.abs(target - s.yaw))

    const force
      = (s.pitchTarget - s.pitch) * PITCH_STIFFNESS
        - s.pitchSpeed * PITCH_DAMPING
    s.pitchSpeed += force * dt
    s.pitch += s.pitchSpeed * dt
    energy = Math.max(
      energy,
      Math.abs(s.pitchSpeed),
      Math.abs(s.pitchTarget - s.pitch),
    )
  }
  for (let i = 0; i < s.bumps.length; i++) {
    const target = i === s.hovered && s.pitch > 0.1 ? BUMP : 0
    s.bumpSpeeds[i]
      += ((target - s.bumps[i]) * BUMP_STIFFNESS
        - s.bumpSpeeds[i] * BUMP_DAMPING)
      * dt
    s.bumps[i] += s.bumpSpeeds[i] * dt
    energy = Math.max(
      energy,
      Math.abs(s.bumpSpeeds[i]) * 0.1,
      Math.abs(target - s.bumps[i]),
    )
  }
  return energy
}

function tick(now: number): void {
  s.raf = 0
  const dt = s.last ? Math.min((now - s.last) / 1000, 1 / 30) : 1 / 60
  s.last = now
  const energy = stepSprings(dt)
  draw()
  if ((s.drag || energy > REST_EPSILON) && s.visible) {
    s.raf = requestAnimationFrame(tick)
  }
  else {
    s.last = 0
  }
}

// Swing round from straight on as it tilts up, coasting to a stop at
// the resting turn.
function turnIn(): void {
  if (Math.abs(s.yaw) > 2 * DEG)
    return
  if (s.reduceMotion)
    s.yaw = YAW_TERRAIN
  else
    s.yawSpeed = SPIN_IN
}

function wake(): void {
  if (s.reduceMotion) {
    // No travel: everything lands where it's going.
    s.pitch = s.pitchTarget
    s.yaw = clamp(s.yaw, -YAW_LIMIT, YAW_LIMIT)
    s.pitchSpeed = 0
    s.yawSpeed = 0
    s.bumps.fill(0)
    draw()
    return
  }
  if (!s.raf && s.visible)
    s.raf = requestAnimationFrame(tick)
}

// Observers, listeners and the first frame. Reruns when the days change,
// which is the only thing the draw functions close over.
function setup(): () => void {
  const el = canvas.value
  if (!el)
    return () => {}
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  s.reduceMotion = motion.matches
  let disposed = false
  const resize = new ResizeObserver(([entry]) => {
    if (disposed)
      return
    s.width = entry.contentRect.width
    s.height = entry.contentRect.height
    s.dpr = Math.min(window.devicePixelRatio || 1, 2)
    el.width = Math.round(s.width * s.dpr)
    el.height = Math.round(s.height * s.dpr)
    draw()
  })
  resize.observe(el)

  let onScreen = false
  const update = (): void => {
    s.visible = onScreen && !document.hidden
    if (s.visible) {
      if (!s.started) {
        s.started = true
        if (s.pitchTarget > 0)
          turnIn()
      }
      wake()
    }
    else if (s.raf) {
      cancelAnimationFrame(s.raf)
      s.raf = 0
      s.last = 0
    }
  }
  const intersection = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    update()
  })
  intersection.observe(el)
  document.addEventListener('visibilitychange', update)

  // Repaint when the theme flips, since the canvas reads its colours.
  const repaint = (): void => {
    palette = null
    draw()
  }
  const theme = new MutationObserver(repaint)
  theme.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'style', 'data-theme'],
  })
  const scheme = window.matchMedia('(prefers-color-scheme: dark)')
  scheme.addEventListener('change', repaint)

  return () => {
    disposed = true
    resize.disconnect()
    intersection.disconnect()
    theme.disconnect()
    scheme.removeEventListener('change', repaint)
    document.removeEventListener('visibilitychange', update)
    cancelAnimationFrame(s.raf)
    s.raf = 0
  }
}

let cleanup: (() => void) | undefined
onMounted(() => {
  cleanup = setup()
})
watch(cells, () => {
  if (!cleanup)
    return
  cleanup()
  cleanup = setup()
}, { flush: 'post' })
onBeforeUnmount(() => cleanup?.())

function setView(nextFlat: boolean, origin?: { col: number, row: number }): void {
  flat.value = nextFlat
  s.origin = origin ?? { col: nextFlat ? weeks.value : 0, row: 3 }
  s.pitchTarget = nextFlat ? 0 : PITCH_TERRAIN
  s.yawSpeed = 0
  if (!nextFlat)
    turnIn()
  wake()
}

function localPoint(event: PointerEvent): { x: number, y: number } {
  const rect = canvas.value?.getBoundingClientRect()
  return rect
    ? { x: event.clientX - rect.left, y: event.clientY - rect.top }
    : { x: 0, y: 0 }
}

function hover(cell: Cell | null): void {
  const index = cell ? cell.index : -1
  if (index !== s.hovered) {
    s.hovered = index
    active.value = cell
    if (s.reduceMotion)
      draw()
    else
      wake()
  }
}

function handlePointerDown(event: PointerEvent): void {
  if (event.pointerType === 'mouse' && event.button !== 0)
    return
  const { x, y } = localPoint(event)
  const target = event.currentTarget as HTMLCanvasElement
  target.setPointerCapture(event.pointerId)
  const cell = hitTest(x, y)
  if (cell)
    s.origin = { col: cell.col, row: cell.row }
  s.drag = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    yaw: s.yaw,
    pitch: s.pitch,
    moved: false,
    samples: [{ t: event.timeStamp, x: event.clientX, y: event.clientY }],
  }
  s.yawSpeed = 0
  s.pitchSpeed = 0
  dragging.value = true
  hover(cell)
  wake()
}

function handlePointerMove(event: PointerEvent): void {
  const drag = s.drag
  if (!drag || drag.id !== event.pointerId) {
    if (event.pointerType === 'mouse') {
      const { x, y } = localPoint(event)
      hover(hitTest(x, y))
    }
    return
  }
  const dx = event.clientX - drag.x
  const dy = event.clientY - drag.y
  if (!drag.moved && Math.hypot(dx, dy) > 4)
    drag.moved = true
  if (!drag.moved)
    return
  s.yaw = rubber(drag.yaw + dx * DRAG_YAW, -YAW_LIMIT, YAW_LIMIT)
  s.pitch = rubber(drag.pitch + dy * DRAG_PITCH, 0, PITCH_LIMIT)
  drag.samples.push({
    t: event.timeStamp,
    x: event.clientX,
    y: event.clientY,
  })
  if (drag.samples.length > 5)
    drag.samples.shift()
  if (s.reduceMotion)
    draw()
  else
    wake()
}

function handlePointerUp(event: PointerEvent): void {
  const drag = s.drag
  if (!drag || drag.id !== event.pointerId)
    return
  s.drag = null
  dragging.value = false
  if (!drag.moved) {
    wake()
    return
  }
  // Velocity from the last few samples, in px per second.
  const first = drag.samples[0]
  const lastSample = drag.samples.at(-1) ?? first
  const dt = Math.max((lastSample.t - first.t) / 1000, 0.016)
  const vx = (lastSample.x - first.x) / dt
  const vy = (lastSample.y - first.y) / dt
  const recent = event.timeStamp - lastSample.t < 80
  s.yawSpeed = recent ? vx * DRAG_YAW : 0
  s.pitchSpeed = recent ? vy * DRAG_PITCH : 0
  // Land on whichever view the throw is heading for.
  const projected = s.pitch + s.pitchSpeed * 0.15
  const nextFlat = projected < PITCH_TERRAIN / 2
  flat.value = nextFlat
  s.pitchTarget = nextFlat ? 0 : PITCH_TERRAIN
  wake()
}

function handlePointerLeave(event: PointerEvent): void {
  if (!s.drag && event.pointerType === 'mouse')
    hover(null)
}

function handleBlur(): void {
  // Keyboard reading ends with focus; don't leave a day lit.
  if (!s.drag)
    hover(null)
}

const MOVES: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

function handleKeyDown(event: KeyboardEvent): void {
  const move = MOVES[event.key]
  if (!move)
    return
  event.preventDefault()
  const list = cells.value
  const current = list[s.hovered] ?? list.at(-1)
  if (!current)
    return
  const col = current.col + move[0]
  const row = current.row + move[1]
  const next = list.find(c => c.col === col && c.row === row)
  hover(next ?? current)
}

const VIEWS = [
  ['Flat', true],
  ['Terrain', false],
] as const

const readout = computed(() => active.value
  ? `${active.value.count} ${active.value.count === 1 ? 'contribution' : 'contributions'} on ${formatDay(active.value.date)}`
  : `${total.value.toLocaleString('en-US')} contributions in the last ${weeks.value} weeks`)
</script>

<template>
  <div
    :class="cn(
      'w-full max-w-2xl select-none rounded-3xl border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100',
      '[--terrain-0:#f4f4f5] [--terrain-1:#d4d4d8] [--terrain-2:#a1a1aa] [--terrain-3:#52525b] [--terrain-4:#18181b] [--terrain-accent:#10b981] [--terrain-text:#a1a1aa]',
      'dark:[--terrain-0:#27272a] dark:[--terrain-1:#3f3f46] dark:[--terrain-2:#71717a] dark:[--terrain-3:#a1a1aa] dark:[--terrain-4:#f4f4f5] dark:[--terrain-accent:#34d399] dark:[--terrain-text:#71717a]',
      props.class,
    )"
  >
    <div class="flex items-start justify-between gap-4 p-5 pb-0">
      <div class="min-w-0">
        <p class="font-medium text-sm">
          {{ title }}
        </p>
        <p
          aria-live="polite"
          class="mt-0.5 truncate text-sm text-zinc-500 tabular-nums dark:text-zinc-400"
        >
          {{ readout }}
        </p>
      </div>
      <div class="flex shrink-0 rounded-full bg-zinc-100 p-0.5 text-xs dark:bg-zinc-900">
        <button
          v-for="[name, value] in VIEWS"
          :key="name"
          :aria-pressed="flat === value"
          :class="cn(
            'rounded-full px-3 py-1 font-medium outline-none transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400',
            flat === value
              ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-50'
              : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100',
          )"
          type="button"
          @click="flat !== value && setView(value)"
        >
          {{ name }}
        </button>
      </div>
    </div>

    <!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->
    <canvas
      ref="canvas"
      :aria-label="`${title}: ${total.toLocaleString('en-US')} contributions over ${weeks} weeks. Use the arrow keys to read each day.`"
      :class="cn(
        'block h-72 w-full touch-pan-y rounded-b-3xl outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:focus-visible:ring-zinc-400 focus-visible:ring-inset',
        dragging ? 'cursor-grabbing' : 'cursor-grab',
      )"
      role="img"
      tabindex="0"
      @blur="handleBlur"
      @keydown="handleKeyDown"
      @lostpointercapture="handlePointerUp"
      @pointercancel="handlePointerUp"
      @pointerdown="handlePointerDown"
      @pointerleave="handlePointerLeave"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
    />

    <div class="flex items-center justify-end gap-1 px-5 pb-4 text-xs text-zinc-500 dark:text-zinc-400">
      <span class="mr-1">Less</span>
      <span
        v-for="level in [0, 1, 2, 3, 4]"
        :key="level"
        class="size-2.5 rounded-[3px]"
        :style="{ background: `var(--terrain-${level})` }"
      />
      <span class="ml-1">More</span>
    </div>
  </div>
</template>
