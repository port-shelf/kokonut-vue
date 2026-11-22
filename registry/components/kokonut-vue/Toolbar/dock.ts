import type { Component } from 'vue'

export type DockEdge = 'top' | 'right' | 'bottom' | 'left'

export interface DockTool {
  id: string
  label: string
  icon: Component
  /** A single key that picks this tool, such as "V". */
  shortcut?: string
  /** CSS cursor for the canvas while this tool is active. */
  cursor?: string
  /** Sub-tools, shown in a flyout. The button shows the last one picked. */
  tools?: DockTool[]
}

export interface TipState {
  label: string
  shortcut?: string
  x: number
  y: number
  animated: boolean
}

export interface Hint {
  show: (el: HTMLElement, label: string, shortcut?: string) => void
  hide: () => void
}

export interface DragSample { t: number, x: number, y: number, cx: number, cy: number }

export interface DragState {
  dx: number
  dy: number
  left: number
  top: number
  /** Recent pointer-driven positions: `x`/`y` unclamped, `cx`/`cy` as drawn. */
  samples: DragSample[]
}

/** Gap between the dock and the canvas edge, in px (Tailwind `3`). */
export const EDGE_GAP = 12
export const TIP_DELAY = 400
/** How long the tooltip group stays warm after a tooltip hides. */
export const TIP_WARM = 300
export const TIP_OFFSET = 8
export const LONG_PRESS = 350
/** iOS scroll deceleration; projects a flick about half a second ahead. */
export const DECELERATION = 0.998
export const PROJECTION = DECELERATION / (1 - DECELERATION)
export const VELOCITY_WINDOW = 100

export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]
export const INSTANT = { duration: 0 }
export const PLATE_SPRING = { type: 'spring', bounce: 0, duration: 0.25 } as const
export const REFLOW_SPRING = { type: 'spring', bounce: 0, duration: 0.4 } as const
/** Slightly underdamped: the dock carries its throw into the edge. */
export const DOCK_SPRING = { type: 'spring', stiffness: 380, damping: 32 } as const
export const DOCK_TWEEN = { duration: 0.2, ease: EASE_OUT } as const

export const NEXT_EDGE: Record<DockEdge, DockEdge> = {
  bottom: 'left',
  left: 'top',
  top: 'right',
  right: 'bottom',
}

/** Where the dock rests before it has measured the canvas (SSR). */
export const RESTING: Record<DockEdge, string> = {
  bottom: 'bottom-3 left-1/2 -translate-x-1/2',
  top: 'top-3 left-1/2 -translate-x-1/2',
  left: 'left-3 top-1/2 -translate-y-1/2',
  right: 'right-3 top-1/2 -translate-y-1/2',
}

/** Popovers open away from the edge, growing out of the dock. */
export const ORIGIN: Record<DockEdge, string> = {
  bottom: '50% 100%',
  top: '50% 0%',
  left: '0% 50%',
  right: '100% 50%',
}

export const TIP_SHIFT: Record<DockEdge, string> = {
  bottom: '-translate-x-1/2 -translate-y-full',
  top: '-translate-x-1/2',
  left: '-translate-y-1/2',
  right: '-translate-x-full -translate-y-1/2',
}

export const FLYOUT_SIDE: Record<DockEdge, string> = {
  bottom: 'bottom-full left-1/2 mb-3 -translate-x-1/2',
  top: 'top-full left-1/2 mt-3 -translate-x-1/2',
  left: 'left-full top-1/2 ml-3 -translate-y-1/2',
  right: 'right-full top-1/2 mr-3 -translate-y-1/2',
}

export const FOCUS_RING
  = 'outline-none focus-visible:ring-2 focus-visible:ring-zinc-500'

export function isVertical(edge: DockEdge): boolean {
  return edge === 'left' || edge === 'right'
}

export function clamp(v: number, min: number, max: number): number {
  return min > max ? (min + max) / 2 : Math.min(max, Math.max(min, v))
}

export function edgeTarget(
  edge: DockEdge,
  width: number,
  height: number,
  dockW: number,
  dockH: number,
): { x: number, y: number } {
  switch (edge) {
    case 'top':
      return { x: width / 2, y: EDGE_GAP + dockH / 2 }
    case 'left':
      return { x: EDGE_GAP + dockW / 2, y: height / 2 }
    case 'right':
      return { x: width - EDGE_GAP - dockW / 2, y: height / 2 }
    default:
      return { x: width / 2, y: height - EDGE_GAP - dockH / 2 }
  }
}

export function nearestEdge(
  x: number,
  y: number,
  width: number,
  height: number,
): DockEdge {
  const distances: [DockEdge, number][] = [
    ['bottom', height - y],
    ['top', y],
    ['left', x],
    ['right', width - x],
  ]
  let best = distances[0]
  for (const entry of distances) {
    if (entry[1] < best[1])
      best = entry
  }
  return best[0]
}

export function dockTransform(x: number, y: number): string {
  return `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
}

/**
 * Where a dock that just changed orientation starts its spring: the side that
 * faces its new wall stays put, so the reflow grows away from the wall.
 */
export function reflowStart(
  edge: DockEdge,
  x: number,
  y: number,
  from: { w: number, h: number },
  to: { w: number, h: number },
  width: number,
  height: number,
): { x: number, y: number } {
  let nx = x
  let ny = y
  if (edge === 'left')
    nx = x - from.w / 2 + to.w / 2
  else if (edge === 'right')
    nx = x + from.w / 2 - to.w / 2
  else if (edge === 'top')
    ny = y - from.h / 2 + to.h / 2
  else
    ny = y + from.h / 2 - to.h / 2
  return {
    x: clamp(nx, to.w / 2, width - to.w / 2),
    y: clamp(ny, to.h / 2, height - to.h / 2),
  }
}

/** Tooltip anchor, relative to the dock box, on the side facing the canvas. */
export function tipPosition(edge: DockEdge, button: DOMRect, dock: DOMRect): { x: number, y: number } {
  const midX = Math.round(button.left + button.width / 2 - dock.left)
  const midY = Math.round(button.top + button.height / 2 - dock.top)
  switch (edge) {
    case 'top':
      return { x: midX, y: Math.round(dock.height + TIP_OFFSET) }
    case 'left':
      return { x: Math.round(dock.width + TIP_OFFSET), y: midY }
    case 'right':
      return { x: -TIP_OFFSET, y: midY }
    default:
      return { x: midX, y: -TIP_OFFSET }
  }
}

const TEXT_ROLES = new Set(['textbox', 'searchbox', 'combobox', 'spinbutton'])

function isEditable(target: EventTarget | null | undefined): boolean {
  if (!(target instanceof HTMLElement))
    return false
  return (
    target.isContentEditable
    || target.tagName === 'INPUT'
    || target.tagName === 'TEXTAREA'
    || target.tagName === 'SELECT'
    || TEXT_ROLES.has(target.getAttribute('role') ?? '')
  )
}

/** True while the person is typing, including inside shadow roots. */
export function isTyping(e: KeyboardEvent): boolean {
  return (
    e.isComposing
    || isEditable(e.composedPath()[0])
    || isEditable(document.activeElement)
  )
}

export function flatten(tools: DockTool[]): { leaves: DockTool[], parentOf: Map<string, string> } {
  const leaves: DockTool[] = []
  const parentOf = new Map<string, string>()
  for (const tool of tools) {
    if (tool.tools?.length) {
      for (const sub of tool.tools) {
        leaves.push(sub)
        parentOf.set(sub.id, tool.id)
      }
    }
    else {
      leaves.push(tool)
    }
  }
  return { leaves, parentOf }
}

export function menuStep(key: string, i: number, n: number): number {
  switch (key) {
    case 'ArrowDown':
      return (i + 1) % n
    case 'ArrowUp':
      return (i - 1 + n) % n
    case 'Home':
      return 0
    case 'End':
      return n - 1
    default:
      return -1
  }
}

/** Release velocity in px/ms: of the pointer (intent) and of the dock (as drawn). */
export function releaseVelocity(samples: DragSample[], now: number): { x: number, y: number, cx: number, cy: number } {
  const recent = samples.filter(s => now - s.t <= VELOCITY_WINDOW)
  const first = recent[0]
  const last = recent.at(-1)
  if (!(first && last) || recent.length < 2)
    return { x: 0, y: 0, cx: 0, cy: 0 }
  const dt = Math.max(1, last.t - first.t)
  return {
    x: (last.x - first.x) / dt,
    y: (last.y - first.y) / dt,
    cx: (last.cx - first.cx) / dt,
    cy: (last.cy - first.cy) / dt,
  }
}

export function rovingStep(key: string, vertical: boolean, i: number, n: number): number {
  if (key === (vertical ? 'ArrowDown' : 'ArrowRight'))
    return (i + 1) % n
  if (key === (vertical ? 'ArrowUp' : 'ArrowLeft'))
    return (i - 1 + n) % n
  if (key === 'Home')
    return 0
  if (key === 'End')
    return n - 1
  return -1
}
