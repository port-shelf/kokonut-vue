export const LIFT_Z = 18
const MAX_TILT = 7

interface SpringConfig {
  k: number
  c: number
}

function spring(k: number, zeta: number): SpringConfig {
  return {
    k,
    c: 2 * Math.sqrt(k) * zeta,
  }
}

const MOVE_SPRING = spring(420, 0.76)
const LIFT_SPRING = spring(520, 0.82)
const TILT_SPRING = spring(260, 0.6)
const STEP = 1 / 120

export interface Body {
  ox: number
  oy: number
  vx: number
  vy: number
  sx: number
  sy: number
  vsx: number
  vsy: number
  lift: number
  vlift: number
  liftTarget: number
  rx: number
  ry: number
  vrx: number
  vry: number
  /** Smoothed pointer velocity (px/ms) while pinned to the pointer. */
  pvx: number
  pvy: number
  /** Seconds to wait before springing home (distance stagger). */
  hold: number
  /** Follows the pointer directly instead of springing home. */
  pinned: boolean
}

function createBody(): Body {
  return {
    ox: 0,
    oy: 0,
    vx: 0,
    vy: 0,
    sx: 1,
    sy: 1,
    vsx: 0,
    vsy: 0,
    lift: 0,
    vlift: 0,
    liftTarget: 0,
    rx: 0,
    ry: 0,
    vrx: 0,
    vry: 0,
    pvx: 0,
    pvy: 0,
    hold: 0,
    pinned: false,
  }
}

/** One semi-implicit Euler step; returns [position, velocity]. */
function integrate(
  x: number,
  v: number,
  target: number,
  cfg: SpringConfig,
  dt: number,
): [number, number] {
  const a = -cfg.k * (x - target) - cfg.c * v
  const nv = v + a * dt
  return [x + nv * dt, nv]
}

const clampTilt = (v: number): number => Math.max(-MAX_TILT, Math.min(MAX_TILT, v))

type NumericKey = {
  [K in keyof Body]: Body[K] extends number ? K : never
}[keyof Body]

/** Steps one position/velocity pair of a body in place. */
function axis(b: Body, pos: NumericKey, vel: NumericKey, target: number, cfg: SpringConfig, dt: number): void {
  const next = integrate(b[pos], b[vel], target, cfg, dt)
  b[pos] = next[0]
  b[vel] = next[1]
}

function stepBody(b: Body, dt: number): void {
  // Lean toward the drag direction: right edge dips when moving right.
  const tiltY = b.pinned ? clampTilt(b.pvx * 9) : 0
  const tiltX = b.pinned ? clampTilt(-b.pvy * 9) : 0
  axis(b, 'ry', 'vry', tiltY, TILT_SPRING, dt)
  axis(b, 'rx', 'vrx', tiltX, TILT_SPRING, dt)
  axis(b, 'lift', 'vlift', b.liftTarget, LIFT_SPRING, dt)
  // Pointer velocity decays when the pointer rests, so the tilt settles.
  b.pvx *= Math.exp(-dt * 10)
  b.pvy *= Math.exp(-dt * 10)
  if (b.hold > 0) {
    b.hold -= dt
    return
  }
  if (!b.pinned) {
    axis(b, 'ox', 'vx', 0, MOVE_SPRING, dt)
    axis(b, 'oy', 'vy', 0, MOVE_SPRING, dt)
  }
  axis(b, 'sx', 'vsx', 1, MOVE_SPRING, dt)
  axis(b, 'sy', 'vsy', 1, MOVE_SPRING, dt)
}

function near(x: number, v: number, target: number, eps: number): boolean {
  return Math.abs(x - target) < eps && Math.abs(v) < eps * 10
}

function isSettled(b: Body): boolean {
  if (b.pinned || b.hold > 0) {
    return false
  }
  return (
    near(b.ox, b.vx, 0, 0.2)
    && near(b.oy, b.vy, 0, 0.2)
    && near(b.sx, b.vsx, 1, 0.001)
    && near(b.sy, b.vsy, 1, 0.001)
    && near(b.lift, b.vlift, b.liftTarget, 0.002)
    && near(b.rx, b.vrx, 0, 0.02)
    && near(b.ry, b.vry, 0, 0.02)
  )
}

function snapBody(b: Body): void {
  if (!b.pinned) {
    b.ox = 0
    b.oy = 0
  }
  b.vx = 0
  b.vy = 0
  b.sx = 1
  b.sy = 1
  b.vsx = 0
  b.vsy = 0
  b.lift = b.liftTarget
  b.vlift = 0
  b.rx = 0
  b.ry = 0
  b.vrx = 0
  b.vry = 0
  b.hold = 0
}

const r2 = (n: number): number => Math.round(n * 100) / 100
const r3 = (n: number): number => Math.round(n * 1000) / 1000

/**
 * Owns every cell's spring state and writes transforms straight to the DOM,
 * so Vue never re-renders per frame. The loop sleeps once all is settled.
 */
export class GridEngine {
  bodies = new Map<string, Body>()
  els = new Map<string, HTMLElement>()
  reduced = false
  private raf = 0
  private last = 0

  body(id: string): Body {
    let b = this.bodies.get(id)
    if (!b) {
      b = createBody()
      this.bodies.set(id, b)
    }
    return b
  }

  kick(): void {
    if (this.raf || typeof window === 'undefined') {
      return
    }
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }

  stop(): void {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  write(id: string, b: Body): void {
    const el = this.els.get(id)
    if (!el) {
      return
    }
    const surface = el.firstElementChild as HTMLElement | null
    const shadow = surface?.firstElementChild as HTMLElement | null
    const atRest
      = b.ox === 0 && b.oy === 0 && b.lift === 0 && b.rx === 0 && b.ry === 0
    el.style.transform = atRest
      ? ''
      : `translate3d(${r2(b.ox)}px, ${r2(b.oy)}px, ${r2(b.lift * LIFT_Z)}px) rotateX(${r2(b.rx)}deg) rotateY(${r2(b.ry)}deg)`
    if (surface) {
      surface.style.transform
        = b.sx === 1 && b.sy === 1 ? '' : `scale(${r3(b.sx)}, ${r3(b.sy)})`
    }
    if (shadow) {
      shadow.style.opacity = String(r2(Math.max(0, Math.min(1, b.lift))))
    }
  }

  private advance(b: Body, elapsed: number): boolean {
    if (this.reduced) {
      snapBody(b)
      return false
    }
    let t = elapsed
    while (t > 0) {
      const dt = Math.min(STEP, t)
      stepBody(b, dt)
      t -= dt
    }
    if (isSettled(b)) {
      snapBody(b)
      return false
    }
    return true
  }

  private readonly tick = (now: number): void => {
    const elapsed = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    let active = false
    for (const [id, b] of this.bodies) {
      active = this.advance(b, elapsed) || active
      this.write(id, b)
    }
    this.raf = active ? requestAnimationFrame(this.tick) : 0
  }
}
