export const SIZE = 240
export const C = SIZE / 2
export const R = 90
export const STROKE = 22
// Degrees left empty between categories.
export const GAP = 2.4
// Spring for the ring's angle: rate in rad/s and damping ratio. A touch under
// critical so a flick settles onto its category with a small give.
export const RATE = 11
export const DAMPING = 0.78
// How far ahead a flick is projected when choosing where it lands, in seconds.
export const PROJECT = 0.2
// Movement under this many pixels is a tap, not a spin.
export const TAP_SLOP = 5

export interface SpendingCategory {
  name: string
  amount: number
  /** Change from last month, in percent. */
  change?: number
  /** Tailwind classes for the segment stroke and the legend dot. */
  stroke: string
  dot: string
}

export interface Span {
  from: number
  to: number
  mid: number
}

/** Wraps an angle into -180..180. */
export function wrap(deg: number): number {
  return ((((deg + 180) % 360) + 360) % 360) - 180
}

/** A point on the ring, with 0° at the top and angles running clockwise. */
export function polar(deg: number, r = R): readonly [number, number] {
  const rad = (deg * Math.PI) / 180
  return [C + r * Math.sin(rad), C - r * Math.cos(rad)] as const
}

export function arc(from: number, to: number): string {
  const [x0, y0] = polar(from)
  const [x1, y1] = polar(to)
  const large = to - from > 180 ? 1 : 0
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
}

/** The category whose slice covers an angle on the ring. */
export function sliceAt(spans: { from: number, to: number }[], deg: number): number {
  const a = ((deg % 360) + 360) % 360
  const index = spans.findIndex(s => a >= s.from && a < s.to)
  return index === -1 ? 0 : index
}

/** One step of a damped spring, in small slices for stability. */
export function springStep(
  state: { a: number, v: number },
  target: number,
  dt: number,
): boolean {
  const slices = Math.ceil(dt / (1 / 240))
  const h = dt / slices
  for (let i = 0; i < slices; i++) {
    const accel
      = -RATE * RATE * (state.a - target) - 2 * DAMPING * RATE * state.v
    state.v += accel * h
    state.a += state.v * h
  }
  return Math.abs(state.a - target) < 0.05 && Math.abs(state.v) < 2
}

/** Where each category's slice starts and ends, in degrees. */
export function spansOf(categories: SpendingCategory[], total: number): Span[] {
  let at = 0
  return categories.map((c) => {
    const sweep = total ? (c.amount / total) * 360 : 360 / categories.length
    const span = { from: at, to: at + sweep, mid: at + sweep / 2 }
    at += sweep
    return span
  })
}
