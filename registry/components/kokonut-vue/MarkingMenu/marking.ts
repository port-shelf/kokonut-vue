import type { Component } from 'vue'

export interface MarkingMenuItem {
  id: string
  label: string
  icon: Component
}

// Hold this long without moving and the menu appears under the finger.
// Move further than FLICK first and it never does: the stroke alone picks.
export const HOLD_MS = 180
export const FLICK = 36
// Inside this radius nothing is picked; letting go there cancels.
export const DEAD_ZONE = 24
// Geometry of the disc, in px.
export const DISC = 112
export const RING = 78
export const HUB = 30
// Selected items lean towards the pointer by this much.
export const LEAN = 7
// How long the stroke's tail stays on screen.
export const TRAIL_MS = 260
export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]

// Arrow keys walk round the ring: right and down go clockwise.
export const MOVE_KEYS: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
}

export type Mode = 'press' | 'sticky'

export interface OpenMenu {
  // Where the disc is drawn: the press point, nudged inside the surface.
  x: number
  y: number
  mode: Mode
  fromKeyboard: boolean
}

export interface Gesture {
  id: number
  x: number
  y: number
  stage: 'pending' | 'menu' | 'flick'
  timer: number
}

export interface Flash {
  item: MarkingMenuItem
  x: number
  y: number
  key: number
}

export const round = (n: number): number => Math.round(n * 100) / 100

/** Item index for a direction, clockwise from the top, or -1 if too short. */
export function pick(dx: number, dy: number, count: number): number {
  if (Math.hypot(dx, dy) < DEAD_ZONE) {
    return -1
  }
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90
  const step = 360 / count
  return Math.round((((angle % 360) + 360) % 360) / step) % count
}

/** A ring sector pointing up, spanning `span` degrees. */
export function sectorPath(span: number): string {
  const half = ((span / 2 - 1.5) * Math.PI) / 180
  const inner = HUB + 5
  const outer = DISC - 5
  const point = (r: number, a: number): string =>
    `${round(r * Math.sin(a))} ${round(-r * Math.cos(a))}`
  return [
    `M${point(inner, -half)}`,
    `L${point(outer, -half)}`,
    `A${outer} ${outer} 0 0 1 ${point(outer, half)}`,
    `L${point(inner, half)}`,
    `A${inner} ${inner} 0 0 0 ${point(inner, -half)}`,
    'Z',
  ].join(' ')
}

export function haptic(): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate(4)
  }
}
