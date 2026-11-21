/*
 * Constants, geometry and drawing helpers of the terrain.
 * Ported from Kokonut UI's activity-terrain (https://kokonutui.com/docs/cards/activity-terrain, MIT).
 */

export const DAYS = 7
export const GAP = 0.18
// Tallest column, in cells.
export const MAX_HEIGHT = 4.2
export const DEG = Math.PI / 180
// Tilt of the terrain view; flat is looking straight down.
export const PITCH_TERRAIN = 56 * DEG
export const YAW_TERRAIN = 18 * DEG
// How far it turns before the edges start pulling back.
export const YAW_LIMIT = 38 * DEG
export const PITCH_LIMIT = 66 * DEG
// Drag, in radians per px.
export const DRAG_YAW = 0.32 * DEG
export const DRAG_PITCH = 0.36 * DEG
// Spin keeps going after a flick and slows on this half-life, in seconds.
export const SPIN_HALF_LIFE = 0.16
// The speed that coasts from straight on to the terrain's resting turn.
export const SPIN_IN = (YAW_TERRAIN * Math.LN2) / SPIN_HALF_LIFE
// Springs, per second squared and per second.
export const PITCH_STIFFNESS = 140
export const PITCH_DAMPING = 2 * Math.sqrt(PITCH_STIFFNESS)
export const EDGE_STIFFNESS = 180
export const BUMP_STIFFNESS = 400
export const BUMP_DAMPING = 2 * Math.sqrt(BUMP_STIFFNESS) * 0.7
export const BUMP = 0.45
// Columns rise in a wave from where you grabbed; the far end lags by this
// share of the whole rise.
export const WAVE = 0.7
export const PADDING = 28
export const REST_EPSILON = 0.0005
export const LABELS = ['Mon', '', 'Wed', '', 'Fri', '', '']

export interface Cell {
  index: number
  col: number
  row: number
  count: number
  level: number
  height: number
  date: Date
}

export interface Pose {
  yaw: number
  pitch: number
  scale: number
  cx: number
  cy: number
}

export type Rgb = [number, number, number]

export interface Palette {
  levels: Rgb[]
  accent: Rgb
  text: string
  font: string
}

export interface Face {
  points: number[][]
  tone: number
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

// A gentle overshoot, so each column pops as it lands.
export function easeOutBack(t: number): number {
  const c = 1.4
  const u = t - 1
  return 1 + (c + 1) * u * u * u + c * u * u
}

// Resistance past an edge: the further out, the less it moves.
export function rubber(value: number, min: number, max: number): number {
  if (value < min)
    return min - 0.18 * (1 - Math.exp((value - min) / 0.18))
  if (value > max)
    return max + 0.18 * (1 - Math.exp((max - value) / 0.18))
  return value
}

// Deterministic demo data: busy weekdays, quiet weekends, a few streaks.
export function demoData(weeks: number): number[] {
  let seed = 7
  const random = (): number => {
    seed = (seed * 16_807) % 2_147_483_647
    return seed / 2_147_483_647
  }
  const out: number[] = []
  for (let i = 0; i < weeks * DAYS; i++) {
    const weekend = i % DAYS >= 5
    const season = 0.55 + 0.45 * Math.sin(i / 23)
    const streak = random() > 0.82 ? 2.2 : 1
    const quiet = random() < (weekend ? 0.55 : 0.12)
    out.push(
      quiet ? 0 : Math.round((weekend ? 3 : 9) * season * streak * random()),
    )
  }
  return out
}

function parseDay(value: string): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export function buildCells(data: number[], endDate: string): Cell[] {
  const end = parseDay(endDate)
  const start = new Date(end.getTime() - (data.length - 1) * 86_400_000)
  // Rows run Monday to Sunday.
  const offset = (start.getUTCDay() + 6) % 7
  const max = Math.max(1, ...data)
  return data.map((count, index): Cell => {
    const slot = index + offset
    const norm = count / max
    return {
      index,
      col: Math.floor(slot / DAYS),
      row: slot % DAYS,
      count,
      level: count === 0 ? 0 : Math.ceil(norm * 4),
      height: 0.06 + norm ** 0.85 * MAX_HEIGHT,
      date: new Date(start.getTime() + index * 86_400_000),
    }
  })
}

function hexToRgb(value: string): Rgb {
  const hex = value.trim().replace('#', '')
  const n = Number.parseInt(
    hex.length === 3 ? hex.replace(/./g, '$&$&') : hex,
    16,
  )
  return [Math.floor(n / 65_536) % 256, Math.floor(n / 256) % 256, n % 256]
}

export function shade([r, g, b]: Rgb, amount: number): string {
  const k = 1 - amount
  return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`
}

export function readPalette(node: HTMLElement): Palette {
  const style = getComputedStyle(node)
  const read = (name: string): string => style.getPropertyValue(name) || '#888888'
  return {
    levels: [0, 1, 2, 3, 4].map(l => hexToRgb(read(`--terrain-${l}`))),
    accent: hexToRgb(read('--terrain-accent')),
    text: read('--terrain-text'),
    font: style.fontFamily,
  }
}

export function project(pose: Pose, x: number, y: number, z: number): number[] {
  const cos = Math.cos(pose.yaw)
  const sin = Math.sin(pose.yaw)
  const xr = x * cos - z * sin
  const zr = x * sin + z * cos
  return [
    pose.cx + xr * pose.scale,
    pose.cy
    + (zr * Math.cos(pose.pitch) - y * Math.sin(pose.pitch)) * pose.scale,
  ]
}

/** The faces of one column that face the camera, top last. */
export function visibleFaces(pose: Pose, x0: number, z0: number, h: number): Face[] {
  const x1 = x0 + 1 - GAP
  const z1 = z0 + 1 - GAP
  const p = (x: number, y: number, z: number): number[] => project(pose, x, y, z)
  const faces: Face[] = []
  const sin = Math.sin(pose.yaw)
  const cos = Math.cos(pose.yaw)
  if (h > 0.02 && pose.pitch > 0.01) {
    // Of the four walls, the ones whose outward side points at the camera.
    if (cos > 0) {
      faces.push({
        points: [p(x0, 0, z1), p(x1, 0, z1), p(x1, h, z1), p(x0, h, z1)],
        tone: 0.22,
      })
    }
    else {
      faces.push({
        points: [p(x0, 0, z0), p(x1, 0, z0), p(x1, h, z0), p(x0, h, z0)],
        tone: 0.22,
      })
    }
    if (sin > 0.001) {
      faces.push({
        points: [p(x1, 0, z0), p(x1, 0, z1), p(x1, h, z1), p(x1, h, z0)],
        tone: 0.38,
      })
    }
    else if (sin < -0.001) {
      faces.push({
        points: [p(x0, 0, z0), p(x0, 0, z1), p(x0, h, z1), p(x0, h, z0)],
        tone: 0.38,
      })
    }
  }
  faces.push({
    points: [p(x0, h, z0), p(x1, h, z0), p(x1, h, z1), p(x0, h, z1)],
    tone: 0,
  })
  return faces
}

export function inside(points: number[][], x: number, y: number): boolean {
  let hit = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i]
    const [xj, yj] = points[j]
    if (((yi > y) !== (yj > y)) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      hit = !hit
  }
  return hit
}

export function polygon(ctx: CanvasRenderingContext2D, points: number[][]): void {
  ctx.beginPath()
  ctx.moveTo(points[0][0], points[0][1])
  for (let i = 1; i < points.length; i++)
    ctx.lineTo(points[i][0], points[i][1])
  ctx.closePath()
}

export function formatDay(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export function formatMonth(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })
}
