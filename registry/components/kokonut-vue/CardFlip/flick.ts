// Degrees of turn per px of drag.
export const DEG_PER_PX = 0.6
// Spring that lands the card on a face, in degrees and seconds.
export const STIFFNESS = 170
export const DAMPING = 20
// How far ahead (in seconds of release velocity) the landing face is picked.
export const PROJECTION = 0.22
// A release faster than this (deg/s) always turns at least one face.
export const FLICK_SPEED = 450
// Never spin more than this many half turns from one flick.
export const MAX_HALF_TURNS = 6
// Movement below this (px) is a click, not a drag.
export const DRAG_SLOP = 4
// How far the card lifts toward the viewer at 90°, in px.
export const LIFT = 36
// Hover pre-tilt toward the pointer, in degrees.
export const TILT = 6
// Card thickness: stacked slices between the two faces.
export const THICKNESS = 6
export const SLICES = 7
export const SLICE_DEPTHS = Array.from(
  { length: SLICES },
  (_, i) => -THICKNESS / 2 + (THICKNESS * (i + 0.5)) / SLICES,
)
export const SUBSTEP = 1 / 240
// Release velocity is read from the last this-many ms of the drag.
export const VELOCITY_WINDOW = 80

export const INTERACTIVE = 'button, a, input, select, textarea, [data-no-flip]'

export type Axis = 'x' | 'y'

export interface Sim {
  angle: number
  velocity: number
  target: number
  raf: number
  last: number
  reduceMotion: boolean
  pointerId: number | null
  startX: number
  startY: number
  startAngle: number
  dragging: boolean
  samples: { t: number, a: number }[]
}

const mod2 = (n: number): number => ((n % 2) + 2) % 2
export const sideOf = (angle: number): boolean => mod2(Math.round(angle / 180)) === 1
export const nearestFace = (angle: number): number => Math.round(angle / 180) * 180

export function createSim(angle: number): Sim {
  return {
    angle,
    velocity: 0,
    target: angle,
    raf: 0,
    last: 0,
    reduceMotion: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startAngle: 0,
    dragging: false,
    samples: [],
  }
}

export function cardTransform(axis: Axis, angle: number, lift: number): string {
  const rotate = axis === 'y' ? 'rotateY' : 'rotateX'
  return `translateZ(${lift.toFixed(2)}px) ${rotate}(${angle.toFixed(2)}deg)`
}

// A flat band of light sweeps across whichever face is showing, and the face
// dims as it turns away from the light.
export function paintLight(
  axis: Axis,
  sin: number,
  bands: (HTMLElement | null)[],
  shades: (HTMLElement | null)[],
): void {
  const turn = Math.abs(sin)
  const shift = `${(sin * 140).toFixed(1)}%`
  const transform
    = axis === 'y'
      ? `translateX(${shift}) rotate(18deg)`
      : `translateY(${shift}) rotate(72deg)`
  for (const band of bands) {
    if (band) {
      band.style.opacity = (turn * 0.12).toFixed(3)
      band.style.transform = transform
    }
  }
  for (const shade of shades) {
    if (shade)
      shade.style.opacity = (turn * 0.14).toFixed(3)
  }
}

export function releaseVelocity(samples: Sim['samples'], now: number): number {
  const last = samples.at(-1)
  if (!last || now - last.t > VELOCITY_WINDOW)
    return 0
  const first = samples.find(p => last.t - p.t <= VELOCITY_WINDOW)
  if (!first || last.t <= first.t)
    return 0
  return ((last.a - first.a) / (last.t - first.t)) * 1000
}
