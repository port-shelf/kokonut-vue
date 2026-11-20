export const WIDTH = 288
export const HEIGHT = 360
/** Where the cord hangs from, under the lamp shade. */
export const ANCHOR = { x: WIDTH / 2 + 36, y: 116 }
/** The cord is a chain of points joined by fixed-length links. */
export const LINKS = 12
export const LINK = 8.5
/** Simulation step, in seconds. A fixed step keeps the chain stable on any refresh rate. */
export const STEP = 1 / 120
const GRAVITY = 1400
const DAMPING = 0.992
/** Fastest a link may move in one step. Letting go of a stretched cord would otherwise fling it up into the shade. */
const MAX_SPEED = 4
/** A cord has a little stiffness: two links apart, points never get closer than this. */
const BEND_MIN = LINK * 1.9
const BEND_STIFFNESS = 0.8
const ITERATIONS = 14
/** How far past its length the cord has to be pulled to click the switch. */
export const CLICK_PULL = 22
/** How far the cord can stretch at all. The stretch flattens out, so it slows down instead of stopping at a wall. */
const MAX_STRETCH = 34
/** Below this movement per step for a while, the chain is at rest and the loop stops. */
export const REST_EPSILON = 0.015
export const REST_STEPS = 24

export interface Chain {
  xs: Float64Array
  ys: Float64Array
  held: number
}

export interface Sim extends Chain {
  pxs: Float64Array
  pys: Float64Array
  raf: number
  last: number
  carry: number
  still: number
  targetX: number
  targetY: number
  armed: boolean
  reduceMotion: boolean
}

function damp(distance: number, max: number): number {
  return max * (1 - Math.exp(-distance / max))
}

export function haptic(): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator)
    navigator.vibrate(8)
}

/**
 * Move points a and b towards `length` apart. A bend constraint only ever
 * pushes apart, and only part of the way each pass: stiff, not rigid.
 */
function relax(chain: Chain, a: number, b: number, length: number, bend: boolean): void {
  const { xs, ys, held } = chain
  const aFixed = a === 0 || a === held
  const bFixed = b === held
  if (aFixed && bFixed)
    return
  const dx = xs[b] - xs[a]
  const dy = ys[b] - ys[a]
  const dist = Math.hypot(dx, dy) || 0.0001
  if (bend && dist >= length)
    return
  const diff = ((dist - length) / dist) * (bend ? BEND_STIFFNESS : 1)
  let wa = 0.5
  if (aFixed)
    wa = 0
  else if (bFixed)
    wa = 1
  xs[a] += dx * diff * wa
  ys[a] += dy * diff * wa
  xs[b] -= dx * diff * (1 - wa)
  ys[b] -= dy * diff * (1 - wa)
}

/** A smooth curve through the chain's points. */
export function cordPath(xs: Float64Array, ys: Float64Array): string {
  let d = `M${xs[0].toFixed(2)} ${ys[0].toFixed(2)}`
  for (let i = 1; i < xs.length - 1; i++) {
    const mx = (xs[i] + xs[i + 1]) / 2
    const my = (ys[i] + ys[i + 1]) / 2
    d += ` Q${xs[i].toFixed(2)} ${ys[i].toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)}`
  }
  const n = xs.length - 1
  d += ` L${xs[n].toFixed(2)} ${ys[n].toFixed(2)}`
  return d
}

function restingChain(): { xs: Float64Array, ys: Float64Array } {
  const xs = new Float64Array(LINKS + 1)
  const ys = new Float64Array(LINKS + 1)
  for (let i = 0; i <= LINKS; i++) {
    xs[i] = ANCHOR.x
    ys[i] = ANCHOR.y + i * LINK
  }
  return { xs, ys }
}

export const REST = restingChain()
export const REST_PATH = cordPath(REST.xs, REST.ys)

export function createSim(): Sim {
  return {
    xs: Float64Array.from(REST.xs),
    ys: Float64Array.from(REST.ys),
    pxs: Float64Array.from(REST.xs),
    pys: Float64Array.from(REST.ys),
    raf: 0,
    last: 0,
    carry: 0,
    still: 0,
    // The link being held, and where the hand is holding it.
    held: -1,
    targetX: 0,
    targetY: 0,
    armed: true,
    reduceMotion: false,
  }
}

/**
 * Verlet: each free link keeps the velocity it had last step, plus gravity.
 * The held link goes to the hand.
 */
function integrate(s: Sim): number {
  const { xs, ys, pxs, pys } = s
  let moved = 0
  for (let i = 1; i <= LINKS; i++) {
    if (i === s.held)
      continue
    let vx = (xs[i] - pxs[i]) * DAMPING
    let vy = (ys[i] - pys[i]) * DAMPING
    const speed = Math.hypot(vx, vy)
    if (speed > MAX_SPEED) {
      vx *= MAX_SPEED / speed
      vy *= MAX_SPEED / speed
    }
    pxs[i] = xs[i]
    pys[i] = ys[i]
    xs[i] += vx
    ys[i] += vy + GRAVITY * STEP * STEP
    moved = Math.max(moved, Math.abs(vx) + Math.abs(vy))
  }
  if (s.held > 0) {
    const i = s.held
    moved = Math.max(moved, Math.abs(s.targetX - xs[i]) + Math.abs(s.targetY - ys[i]))
    pxs[i] = xs[i]
    pys[i] = ys[i]
    xs[i] = s.targetX
    ys[i] = s.targetY
  }
  return moved
}

/**
 * Pull each link back to its length, and keep points two links apart from
 * folding too close. The anchor and the held link don't move; everything
 * else shares the correction.
 */
function constrain(s: Sim): void {
  for (let k = 0; k < ITERATIONS; k++) {
    for (let i = 0; i < LINKS; i++)
      relax(s, i, i + 1, LINK, false)
    for (let i = 0; i + 2 <= LINKS; i++)
      relax(s, i, i + 2, BEND_MIN, true)
  }
}

/** One fixed simulation step. Returns how far the chain moved. */
export function step(s: Sim): number {
  const moved = integrate(s)
  constrain(s)
  return moved
}

/**
 * The hand can pull the cord a little past its length, with growing
 * resistance, but never pull it off the anchor.
 */
export function reach(index: number, x: number, y: number): { x: number, y: number, pull: number } {
  const dx = x - ANCHOR.x
  const dy = y - ANCHOR.y
  const dist = Math.hypot(dx, dy) || 0.0001
  const length = index * LINK
  if (dist <= length)
    return { x, y, pull: 0 }
  const allowed = length + damp(dist - length, MAX_STRETCH)
  return {
    x: ANCHOR.x + (dx / dist) * allowed,
    y: ANCHOR.y + (dy / dist) * allowed,
    pull: dy > 0 ? (allowed - length) * (dy / dist) : 0,
  }
}
