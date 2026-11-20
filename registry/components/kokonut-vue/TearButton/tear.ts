export const HEIGHT = 68
export const BODY_WIDTH = 236
export const STUB_WIDTH = 76
/** How far (deg) the stub swings, about the foot of the perforation, before the last fibre gives. */
export const TEAR_ANGLE = 34
/**
 * The perforation tears hole by hole: each one holds for a moment, then
 * gives. That stick-slip is what makes it feel like paper.
 */
const HOLES = 7
const HOLD = 0.55
const HOLD_SHARE = 0.3
/** The stub's swing chases the hand on a stiff spring, so the slips snap. */
const SWING_STIFFNESS = 900
const SWING_DAMPING = 42
const RETURN_STIFFNESS = 520
const RETURN_DAMPING = 22
/** Once free: px and seconds. */
const GRAVITY = 2600
export const FALL_DISTANCE = 220
export const STEP = 1 / 120
/** Ragged edge of the tear, as offsets in px along the perforation. */
const FIBRES = [
  1.6,
  0.4,
  2.2,
  0.9,
  1.8,
  0.2,
  2.4,
  1.1,
  0.5,
  2,
  1.4,
  0.3,
  2.3,
  0.8,
  1.7,
  0.1,
  2.1,
  1.2,
  0.6,
  1.9,
]
export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'

export type Phase = 'idle' | 'tearing' | 'flying' | 'torn'
export type TearTone = 'default' | 'muted' | 'danger'

export interface TearSim {
  angle: number
  speed: number
  target: number
  held: boolean
  grabAngle: number
  hole: number
  raf: number
  last: number
  carry: number
  /** Free flight, once torn. */
  x: number
  y: number
  vx: number
  vy: number
  spin: number
  /** The hand's recent movement, for the throw. */
  px: number
  py: number
  pt: number
  pvx: number
  pvy: number
  auto: number
  flying: boolean
  reduceMotion: boolean
}

export function createSim(): TearSim {
  return {
    angle: 0,
    speed: 0,
    target: 0,
    held: false,
    grabAngle: 0,
    hole: 0,
    raf: 0,
    last: 0,
    carry: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    spin: 0,
    px: 0,
    py: 0,
    pt: 0,
    pvx: 0,
    pvy: 0,
    auto: 0,
    flying: false,
    reduceMotion: false,
  }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function haptic(ms: number): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator)
    navigator.vibrate(ms)
}

/** Raw pull (0..1+) to how far the tear has run, holding at each hole. */
export function stickSlip(pull: number): number {
  const scaled = clamp(pull, 0, 1) * HOLES
  const hole = Math.min(Math.floor(scaled), HOLES - 1)
  const f = scaled - hole
  const given
    = f < HOLD
      ? (f / HOLD) * HOLD_SHARE
      : HOLD_SHARE + ((f - HOLD) / (1 - HOLD)) * (1 - HOLD_SHARE)
  return (hole + given) / HOLES
}

/**
 * One side of the tear as a clip-path: ragged down to `tip` (px from the
 * top), straight below. `side` is 1 for the body's right edge, -1 for the
 * stub's left edge.
 */
export function tornEdge(tip: number, width: number, side: 1 | -1): string {
  const points: string[] = []
  const edge = side === 1 ? width : 0
  const far = side === 1 ? 0 : width
  points.push(`${far}px 0px`)
  const rows = Math.ceil((tip / HEIGHT) * FIBRES.length)
  for (let k = 0; k <= rows; k++) {
    const y = Math.min((k / FIBRES.length) * HEIGHT, tip)
    const x = edge - side * FIBRES[k % FIBRES.length]
    points.push(`${x.toFixed(1)}px ${y.toFixed(1)}px`)
  }
  points.push(`${edge}px ${tip.toFixed(1)}px`, `${edge}px ${HEIGHT}px`)
  points.push(`${far}px ${HEIGHT}px`)
  return `polygon(${points.join(',')})`
}

/** Ticket notches, cut where the perforation meets the top and bottom edges. */
const NOTCH = 7
export const bodyMask = `radial-gradient(circle at 100% 0, #0000 ${NOTCH}px, #000 ${NOTCH + 0.5}px) top / 100% 51% no-repeat, radial-gradient(circle at 100% 100%, #0000 ${NOTCH}px, #000 ${NOTCH + 0.5}px) bottom / 100% 51% no-repeat`
export const stubMask = `radial-gradient(circle at 0 0, #0000 ${NOTCH}px, #000 ${NOTCH + 0.5}px) top / 100% 51% no-repeat, radial-gradient(circle at 0 100%, #0000 ${NOTCH}px, #000 ${NOTCH + 0.5}px) bottom / 100% 51% no-repeat`

/**
 * Three of the upstream's secondary-text colours miss WCAG AA 4.5:1 (see
 * registry/a11y-adjustments.json), so they are one step darker than upstream.
 */
export const TONES = {
  default: {
    paper: 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900',
    chip: 'bg-white/10 dark:bg-zinc-900/10',
    chipDone: 'bg-white text-zinc-900 dark:bg-zinc-900 dark:text-white',
    sub: 'text-white/55 dark:text-zinc-900/65',
    stub: 'text-white/60 dark:text-zinc-900/65',
    perforation: 'border-white/30 dark:border-zinc-900/30',
  },
  muted: {
    paper: 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100',
    chip: 'bg-zinc-900/5 dark:bg-white/10',
    chipDone: 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900',
    sub: 'text-zinc-600 dark:text-zinc-400',
    stub: 'text-zinc-600 dark:text-zinc-400',
    perforation: 'border-zinc-900/20 dark:border-white/25',
  },
  danger: {
    paper: 'bg-red-600 text-white',
    chip: 'bg-white/15',
    chipDone: 'bg-white text-red-600',
    sub: 'text-white',
    stub: 'text-white',
    perforation: 'border-white/40',
  },
} as const satisfies Record<TearTone, Record<string, string>>

/** While attached: the swing chases its target, held or springing home. Returns true once the stub has torn through. */
export function stepSwing(s: TearSim): boolean {
  const stiffness = s.held || s.auto ? SWING_STIFFNESS : RETURN_STIFFNESS
  const damping = s.held || s.auto ? SWING_DAMPING : RETURN_DAMPING
  const force = (s.target - s.angle) * stiffness - s.speed * damping
  s.speed += force * STEP
  s.angle += s.speed * STEP
  // A tick for each hole that gives.
  const hole = Math.floor(clamp(s.angle / TEAR_ANGLE, 0, 1) * HOLES)
  if (hole > s.hole)
    haptic(3)
  s.hole = hole
  return s.angle >= TEAR_ANGLE * 0.995
}

/** Free flight. Returns true once the stub has fallen out of sight. */
export function stepFlight(s: TearSim): boolean {
  s.vy += GRAVITY * STEP
  s.x += s.vx * STEP
  s.y += s.vy * STEP
  s.angle += s.spin * STEP
  return s.y > FALL_DISTANCE
}

/**
 * Runs the fixed steps owed since the last frame; true once this phase is
 * over (the stub tore through, or it has fallen out of sight).
 */
export function advance(s: TearSim, elapsed: number): boolean {
  s.carry += elapsed
  let finished = false
  while (s.carry >= STEP && !finished) {
    s.carry -= STEP
    if (s.flying) {
      finished = stepFlight(s)
    }
    else if (s.auto) {
      s.target = Math.min(s.target + STEP * 60, TEAR_ANGLE * 1.05)
      finished = stepSwing(s)
    }
    else {
      finished = stepSwing(s) && s.held
    }
  }
  return finished
}
