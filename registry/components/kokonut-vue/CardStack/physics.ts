// Physics of the deck, ported as is from Kokonut UI's card-stack.

// Resting pose of each slot. The top card sits straight; the ones beneath
// keep a fixed tilt, like a pile squared up by hand.
export const TILTS = [0, -2, 1.5, -1]
export const SLOT_Y = 9
export const SLOT_SCALE = 0.035
export const MAX_SLOT = TILTS.length - 1

// Dragging rotates the card up to this many degrees across its own width.
export const MAX_DRAG_ROTATION = 18
// A release throws the card when it is this fast (px/ms) or this far (share
// of the card's width). Anything less springs home.
export const THROW_VELOCITY = 0.5
export const THROW_DISTANCE = 0.35
// Taps that move less than this open the card instead of dragging it.
export const TAP_SLOP = 5
// Release velocity is measured over the last stretch of the gesture only.
export const VELOCITY_WINDOW = 90

// Springs as stiffness / damping (per second). Home is slightly underdamped
// so a hard release visibly carries through; the flight is looser so a faster
// flick travels further before it turns around.
export const HOME = { k: 420, c: 30 }
export const FLIGHT = { k: 150, c: 15 }
export const RETURN = { k: 240, c: 26 }

export const TOP_Z = 1000

export type Phase = 'rest' | 'drag' | 'out' | 'return'

export interface Pose {
  x: number
  y: number
  r: number
  s: number
}

export interface Body extends Pose {
  vx: number
  vy: number
  vr: number
  vs: number
  phase: Phase
  /** Where a thrown card is headed before it turns around. */
  out: Pose
  /** Unit direction of the throw. */
  dx: number
  dy: number
  /** Z-index override while in flight. */
  z: number | null
  /** Z-index to take at the top of the arc. */
  apexZ: number | null
}

export interface Drag {
  pointerId: number
  index: number
  startX: number
  startY: number
  baseX: number
  baseY: number
  width: number
  /** +1 when grabbed in the top half, −1 in the bottom half. */
  lever: number
  moved: boolean
  samples: { t: number, x: number, y: number }[]
}

export function slotPose(depth: number): Pose {
  const d = Math.min(depth, MAX_SLOT)
  return { x: 0, y: d * SLOT_Y, r: TILTS[d] ?? 0, s: 1 - d * SLOT_SCALE }
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    r: a.r + (b.r - a.r) * t,
    s: a.s + (b.s - a.s) * t,
  }
}

export function poseTransform({ x, y, r, s }: Pose): string {
  return `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${r.toFixed(3)}deg) scale(${s.toFixed(4)})`
}

export function makeBody(depth: number): Body {
  const pose = slotPose(depth)
  return {
    ...pose,
    vx: 0,
    vy: 0,
    vr: 0,
    vs: 0,
    phase: 'rest',
    out: pose,
    dx: 1,
    dy: 0,
    z: null,
    apexZ: null,
  }
}

function springAxis(
  value: number,
  velocity: number,
  target: number,
  spring: { k: number, c: number },
  dt: number,
): readonly [number, number] {
  const accel = -spring.k * (value - target) - spring.c * velocity
  const v = velocity + accel * dt
  return [value + v * dt, v] as const
}

export function stepBody(body: Body, target: Pose, dt: number): void {
  let spring = HOME
  if (body.phase === 'out')
    spring = FLIGHT
  else if (body.phase === 'return')
    spring = RETURN
  // Sub-step so a stiff spring stays stable on a slow frame.
  const steps = Math.max(1, Math.ceil(dt * 240))
  const h = dt / steps
  for (let i = 0; i < steps; i++) {
    [body.x, body.vx] = springAxis(body.x, body.vx, target.x, spring, h);
    [body.y, body.vy] = springAxis(body.y, body.vy, target.y, spring, h);
    [body.r, body.vr] = springAxis(body.r, body.vr, target.r, spring, h);
    [body.s, body.vs] = springAxis(body.s, body.vs, target.s, spring, h)
  }
}

export function isSettled(body: Body, target: Pose): boolean {
  return (
    Math.abs(body.x - target.x) < 0.1
    && Math.abs(body.y - target.y) < 0.1
    && Math.abs(body.r - target.r) < 0.02
    && Math.abs(body.s - target.s) < 0.0005
    && Math.abs(body.vx) + Math.abs(body.vy) < 2
    && Math.abs(body.vr) < 1
    && Math.abs(body.vs) < 0.01
  )
}

/** Distance along (ux, uy) at which a w×h card no longer covers the deck. */
export function clearance(w: number, h: number, ux: number, uy: number): number {
  const along = Math.min(
    ux === 0 ? Number.POSITIVE_INFINITY : w / Math.abs(ux),
    uy === 0 ? Number.POSITIVE_INFINITY : h / Math.abs(uy),
  )
  return along + 24
}

export function releaseVelocity(samples: Drag['samples']): { vx: number, vy: number } {
  const last = samples.at(-1)
  const first = samples.find(
    sample => last && last.t - sample.t <= VELOCITY_WINDOW,
  )
  if (!(first && last) || last.t - first.t < 8)
    return { vx: 0, vy: 0 }
  const dt = last.t - first.t
  return { vx: (last.x - first.x) / dt, vy: (last.y - first.y) / dt }
}

export function cardState(phase: Phase): 'drag' | 'rest' | 'fly' {
  if (phase === 'drag')
    return 'drag'
  return phase === 'rest' ? 'rest' : 'fly'
}
