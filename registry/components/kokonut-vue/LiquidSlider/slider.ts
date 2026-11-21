export const WIDTH = 280
export const HEIGHT = 360
// The glass is a cylinder seen from a little above: its rim and floor are
// ellipses RY tall, its walls run from LEFT to RIGHT.
export const LEFT = 84
export const RIGHT = 196
export const CX = (LEFT + RIGHT) / 2
export const RADIUS = (RIGHT - LEFT) / 2
export const RY = 9
export const RIM_Y = 104
export const FLOOR_Y = 312
// Where the surface sits when the glass is empty and when it is full.
export const EMPTY_Y = FLOOR_Y
export const FULL_Y = RIM_Y + 16

// The surface is a row of columns that each bob up and down and pull on
// their neighbours: a 1D wave. Heights in px, time in seconds.
export const COLUMNS = 34
export const STEP = 1 / 120
export const SPREAD = 2600
export const TENSION = 30
export const DAMPING = 2.4
// Neighbouring columns drag on each other's speed, which smooths out
// the short, jagged ripples and leaves the long sloshes.
export const VISCOSITY = 22
export const MAX_WAVE = 16
// While dragging, the surface under the finger is pulled towards it this
// hard, and the finger's sideways speed piles the liquid up ahead of it.
export const GRAB = 900
export const GRAB_REACH = 2.6
export const GRAB_MAX = 14
export const STIR = 0.55
// The level chases its target on a spring: fast, but not instant, so a quick
// drag leaves the liquid behind the finger for a moment.
export const LEVEL_STIFFNESS = 220
export const LEVEL_DAMPING = 26
export const MAX_BUBBLES = 14
export const REST_EPSILON = 0.02

export interface Bubble {
  x: number
  y: number
  r: number
  speed: number
  phase: number
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function haptic(): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator)
    navigator.vibrate(4)
}

// How far in front of / behind the centre line the surface ellipse reaches at
// each column, precomputed and rounded so server and browser markup match.
export const COLUMN_X: number[] = []
export const DEPTH: number[] = []
for (let i = 0; i < COLUMNS; i++) {
  const t = i / (COLUMNS - 1)
  const x = LEFT + t * (RIGHT - LEFT)
  COLUMN_X.push(Math.round(x * 100) / 100)
  const u = (x - CX) / RADIUS
  DEPTH.push(Math.round(RY * Math.sqrt(Math.max(0, 1 - u * u)) * 100) / 100)
}

export function levelToY(level: number): number {
  return EMPTY_Y - level * (EMPTY_Y - FULL_Y)
}

export function f(n: number): string {
  return n.toFixed(2)
}

/** The top of the liquid: from the back edge across, then the front back. */
export function surfacePath(levelY: number, heights: Float64Array): string {
  let d = ''
  for (let i = 0; i < COLUMNS; i++) {
    const y = Math.min(levelY + heights[i] - DEPTH[i], FLOOR_Y)
    d += `${i === 0 ? 'M' : 'L'}${f(COLUMN_X[i])} ${f(y)}`
  }
  for (let i = COLUMNS - 1; i >= 0; i--) {
    const y = Math.min(levelY + heights[i] + DEPTH[i], FLOOR_Y + DEPTH[i])
    d += `L${f(COLUMN_X[i])} ${f(y)}`
  }
  return `${d}Z`
}

/** The body: the front edge of the surface, down the wall, along the floor. */
export function bodyPath(levelY: number, heights: Float64Array): string {
  let d = ''
  for (let i = 0; i < COLUMNS; i++) {
    const y = Math.min(levelY + heights[i] + DEPTH[i], FLOOR_Y + DEPTH[i])
    d += `${i === 0 ? 'M' : 'L'}${f(COLUMN_X[i])} ${f(y)}`
  }
  d += `L${RIGHT} ${FLOOR_Y} A${RADIUS} ${RY} 0 0 1 ${LEFT} ${FLOOR_Y}Z`
  return d
}

/** A thin line along the front lip, where light catches the surface. */
export function lipPath(levelY: number, heights: Float64Array): string {
  let d = ''
  for (let i = 1; i < COLUMNS - 1; i++) {
    const y = Math.min(levelY + heights[i] + DEPTH[i], FLOOR_Y + DEPTH[i])
    d += `${i === 1 ? 'M' : 'L'}${f(COLUMN_X[i])} ${f(y)}`
  }
  return d
}

/** Surface height (px from the level) at an x, between two columns. */
export function heightAt(heights: Float64Array, x: number): number {
  const t = clamp((x - LEFT) / (RIGHT - LEFT), 0, 1) * (COLUMNS - 1)
  const i = Math.floor(t)
  const j = Math.min(i + 1, COLUMNS - 1)
  return heights[i] + (heights[j] - heights[i]) * (t - i)
}

export const FLAT = new Float64Array(COLUMNS)
