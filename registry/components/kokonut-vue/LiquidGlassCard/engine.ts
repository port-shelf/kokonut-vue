// The turntable engine of NowPlaying: constants and pure helpers that act on a
// plain (non-reactive) state object, exactly as upstream's component body does.

// 33⅓ rpm is 200°/s, one turn every 1.8s.
export const CRUISE = 200
export const CRUISE_MS = 1800
// Fastest a flick may spin the disc (6 turns/s).
export const MAX_OMEGA = 2160
// Time constants (s) for the speed relaxing toward its target: back to
// cruise after a flick, up to speed on play, down to a stop on pause.
const COAST_TAU = 0.45
const SPIN_UP_TAU = 0.22
const SPIN_DOWN_TAU = 0.2
const SETTLE_EPSILON = 2
// Pointer movement this close to the centre gives wild angle jumps.
export const DEAD_ZONE = 10
export const VELOCITY_WINDOW_MS = 80
// A release this long after the last move is a release from rest.
export const STALE_MOVE_MS = 60
// A finger resting on the disc reads as zero speed within ~50ms.
export const HOLD_SETTLE_S = 0.05
// Level bars: resting height, the fall to rest on pause, and the attack.
export const BAR_COUNT = 5
export const BAR_REST = 0.14
const BAR_DECAY_S = 0.3
const BAR_ATTACK_S = 0.08
// Scrubber: how far (px) the rail may stretch past either end.
export const RUBBER_MAX = 18
export const SEEK_STEP = 5
export const RESTART_THRESHOLD = 3
export const MAX_DT = 0.05
export const ROLL_MS = 220
export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
export const RUBBER_RETURN = 'transform 450ms cubic-bezier(0.34, 1.4, 0.64, 1)'

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function damp(distance: number, max: number): number {
  return max * (1 - Math.exp(-distance / max))
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`
}

// Deterministic 1D value noise. The meter is a function of track time, so
// scrubbing back over a passage replays the same levels.
function hash(n: number): number {
  const s = Math.sin(n * 127.1) * 43_758.5453
  return s - Math.floor(s)
}

function noise(x: number): number {
  const i = Math.floor(x)
  const f = x - i
  const u = f * f * (3 - 2 * f)
  return hash(i) * (1 - u) + hash(i + 1) * u
}

function barLevel(index: number, t: number): number {
  return (
    0.6 * noise(t * 4.3 + index * 17.3)
    + 0.4 * noise(t * 9.1 + index * 31.7 + 100)
  )
}

// Up to cruise speed the disc maps 1:1 to the track like a real record;
// faster spins accelerate, so a hard flick can cross most of a song.
export function scrubGain(speed: number): number {
  const excess = Math.max(0, Math.abs(speed) - CRUISE) / CRUISE
  return 1 + 1.5 * excess ** 1.5
}

/** Seconds of track per second, at a disc speed in deg/s. */
function trackRate(omega: number): number {
  return (omega / CRUISE) * scrubGain(omega)
}

export function rotate(angle: number): string {
  return `rotate(${Math.round((angle % 360) * 100) / 100}deg)`
}

export interface Engine {
  angle: number
  omega: number
  time: number
  duration: number
  playing: boolean
  held: boolean
  barDrag: boolean
  /** The one pointer driving the disc or the bar; others are ignored. */
  pointerId: number | null
  visible: boolean
  reduced: boolean
  /** Meter envelope, 0 (rest) to 1 (full). */
  env: number
  /** Disc speed measured from the pointer while held (deg/s). */
  scrubOmega: number
  pointerAngle: number
  center: { x: number, y: number }
  lastMoveAt: number
  samples: { t: number, a: number }[]
  cruise: Animation | null
  cruiseAngle: number
}

export function createEngine(duration: number, playing: boolean): Engine {
  return {
    angle: 0,
    omega: playing ? CRUISE : 0,
    time: 0,
    duration,
    playing,
    held: false,
    barDrag: false,
    pointerId: null,
    visible: true,
    reduced: false,
    env: 0,
    scrubOmega: 0,
    pointerAngle: 0,
    center: { x: 0, y: 0 },
    lastMoveAt: 0,
    samples: [],
    cruise: null,
    cruiseAngle: 0,
  }
}

function readAngle(e: Engine): number {
  if (e.cruise && e.cruise.currentTime !== null)
    return e.cruiseAngle + (Number(e.cruise.currentTime) / CRUISE_MS) * 360

  return e.angle
}

export function stopCruise(e: Engine, disc: HTMLElement | null): void {
  if (!e.cruise)
    return

  e.angle = readAngle(e)
  // Pin the angle inline before cancelling so the disc doesn't flash back.
  if (disc)
    disc.style.transform = rotate(e.angle)

  e.cruise.cancel()
  e.cruise = null
}

// Steady 33⅓ runs as a WAAPI animation on the compositor, so the disc keeps
// turning smoothly even when the main thread is busy.
function startCruise(e: Engine, disc: HTMLElement | null): void {
  if (e.cruise || e.reduced || !disc || typeof disc.animate !== 'function')
    return

  e.angle %= 360
  e.cruiseAngle = e.angle
  e.cruise = disc.animate(
    [
      { transform: `rotate(${e.angle}deg)` },
      { transform: `rotate(${e.angle + 360}deg)` },
    ],
    { duration: CRUISE_MS, iterations: Number.POSITIVE_INFINITY },
  )
  if (!e.visible)
    e.cruise.pause()
}

// Free disc: the speed relaxes toward cruise (playing) or zero (paused) and
// the track follows however far the disc turned.
export function integrateDisc(e: Engine, dt: number, disc: HTMLElement | null): void {
  const target = e.playing ? CRUISE : 0
  if (e.reduced) {
    e.omega = target
    e.time += e.playing ? dt : 0
    return
  }
  if (e.cruise) {
    e.omega = CRUISE
    e.time += dt
    return
  }
  let tau = SPIN_UP_TAU
  if (Math.abs(e.omega) > Math.abs(target))
    tau = e.playing ? COAST_TAU : SPIN_DOWN_TAU

  e.omega = target + (e.omega - target) * Math.exp(-dt / tau)
  if (Math.abs(e.omega - target) < SETTLE_EPSILON)
    e.omega = target

  e.angle += e.omega * dt
  e.time += trackRate(e.omega) * dt
  if (e.playing && e.omega === CRUISE)
    startCruise(e, disc)
}

function meterTarget(e: Engine): number {
  if (e.held)
    return clamp(Math.abs(e.scrubOmega) / CRUISE, 0, 1)

  return clamp(Math.abs(e.omega) / CRUISE, 0, 1)
}

export function updateMeter(e: Engine, dt: number, bars: (HTMLElement | null)[]): void {
  const target = meterTarget(e)
  if (e.reduced) {
    e.env = e.playing ? 1 : 0
  }
  else if (target > e.env) {
    e.env = Math.min(target, e.env + dt / BAR_ATTACK_S)
  }
  else {
    // A linear fall: a full meter takes 300ms to come to rest.
    e.env = Math.max(target, e.env - dt / BAR_DECAY_S)
  }
  // Reduced motion shows one still frame of the meter.
  const t = e.reduced ? 0.37 : e.time
  for (const [i, bar] of bars.entries()) {
    if (bar) {
      const level = BAR_REST + (1 - BAR_REST) * barLevel(i, t) * e.env
      bar.style.transform = `scaleY(${level.toFixed(3)})`
    }
  }
}

function rpmLabel(e: Engine): string {
  if (e.held)
    return `${Math.round(e.scrubOmega / 6)} rpm`

  if (e.omega === CRUISE)
    return '33⅓ rpm'

  return `${Math.round(e.omega / 6)} rpm`
}

export function paint(
  e: Engine,
  disc: HTMLElement | null,
  fill: HTMLElement | null,
  rpm: HTMLElement | null,
): void {
  if (disc && !e.cruise)
    disc.style.transform = rotate(e.angle)

  if (fill) {
    const p = e.duration > 0 ? clamp(e.time / e.duration, 0, 1) : 0
    fill.style.transform = `scaleX(${p.toFixed(4)})`
  }
  const label = rpmLabel(e)
  if (rpm && rpm.textContent !== label)
    rpm.textContent = label
}
