// Constants and math for AttractButton, ported verbatim from Kokonut UI's attract-button.

export interface Filing {
  x: number
  y: number
  /** Rest direction in doubled-angle space (filings have no head or tail). */
  restX: number
  restY: number
  /** Unit vector from the filing toward the button's center. */
  inX: number
  inY: number
  /** 0 at the button's edge, 1 at the field's outer edge. */
  t: number
  fade: number
  len: number
  theta: number
  omega: number
  near: number
}

export interface Controls {
  setFocus: (on: boolean) => void
  touchStart: (event: PointerEvent) => void
}

export const BASE_SPACING = 12
export const FILING_LENGTH = 7
export const LINE_WIDTH = 1.25
export const CLEARANCE = 6
// Rotational spring: slightly under-damped so filings settle with a small,
// physical overshoot rather than snapping.
export const STIFFNESS = 240
export const DAMPING = 21
export const PRESENCE_TAU = 0.07
export const PULL_TAU = 0.09
export const REST_ALPHA = 0.3
export const HALF_PI = Math.PI / 2

export function hash(x: number, y: number, seed: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43_758.5453
  return s - Math.floor(s)
}

export function smoothstep(a: number, b: number, v: number): number {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return k * k * (3 - 2 * k)
}

/** Shortest difference between two undirected angles, in (-π/2, π/2]. */
export function lineDelta(target: number, current: number): number {
  const d = (target - current + HALF_PI) % Math.PI
  return (d < 0 ? d + Math.PI : d) - HALF_PI
}
