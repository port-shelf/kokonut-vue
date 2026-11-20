// The bell and its clapper are two pendulums on the same pivot. Nothing
// couples them but collisions: the swinging bell catches the clapper with
// its lip, flings it across, and it strikes the other side. Angles in deg,
// time in seconds.
export const STEP = 1 / 240
const BELL_STIFFNESS = 380
const BELL_DAMPING = 5
const CLAPPER_STIFFNESS = 150
const CLAPPER_DAMPING = 4
// How far the clapper can swing inside the bell before it hits the lip.
const LIP = 13
const RESTITUTION = 0.45
// Share of a hit that goes into the bell, which is much heavier.
const RECOIL = 0.18
// Impacts harder than this ring out (deg/s, relative).
const STRIKE_SPEED = 260
export const RING_KICK = 600
export const NUDGE_KICK = 160
export const MUTE_KICK = 300
export const REST = 0.05
export const PIVOT = { x: 12, y: 2.5 }
export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'

export interface BellSim {
  bell: number
  bellSpeed: number
  clapper: number
  clapperSpeed: number
  /** Muffled: the clapper is held against the bell and can't strike. */
  muffled: boolean
  raf: number
  last: number
  carry: number
  lastNudge: number
  reduceMotion: boolean
}

export function createSim(): BellSim {
  return {
    bell: 0,
    bellSpeed: 0,
    clapper: 0,
    clapperSpeed: 0,
    muffled: false,
    raf: 0,
    last: 0,
    carry: 0,
    lastNudge: 0,
    reduceMotion: false,
  }
}

export function haptic(ms: number): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator)
    navigator.vibrate(ms)
}

/** Advances both pendulums one step and resolves a clapper hit. */
export function step(s: BellSim, flare: (side: 1 | -1, strength: number) => void): void {
  s.bellSpeed += (-s.bell * BELL_STIFFNESS - s.bellSpeed * BELL_DAMPING) * STEP
  s.bell += s.bellSpeed * STEP
  if (s.muffled) {
    s.clapper = s.bell
    s.clapperSpeed = s.bellSpeed
    return
  }
  s.clapperSpeed += (-s.clapper * CLAPPER_STIFFNESS - s.clapperSpeed * CLAPPER_DAMPING) * STEP
  s.clapper += s.clapperSpeed * STEP
  const relative = s.clapper - s.bell
  if (Math.abs(relative) <= LIP)
    return
  const side = relative > 0 ? 1 : -1
  const impact = (s.clapperSpeed - s.bellSpeed) * side
  s.clapper = s.bell + side * LIP
  if (impact <= 0)
    return
  s.clapperSpeed -= side * impact * (1 + RESTITUTION)
  s.bellSpeed += side * impact * RECOIL
  if (impact > STRIKE_SPEED) {
    // The clapper hits the bell's right wall when it swings right.
    flare(side, impact / 1600)
    haptic(6)
  }
}

/** Total motion left in the pendulums; below `REST` the animation stops. */
export function energy(s: BellSim): number {
  return Math.abs(s.bell) + Math.abs(s.bellSpeed) * 0.02 + Math.abs(s.clapper) + Math.abs(s.clapperSpeed) * 0.02
}
