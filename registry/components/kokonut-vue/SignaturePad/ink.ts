// The pen tip trails the pointer on a spring, which irons out the jitter of
// a hand on a trackpad and gives strokes the swing of real ink. Units are
// px and seconds; the simulation runs at a fixed step.
export const STEP = 1 / 240
export const TIP_STIFFNESS = 2600
export const TIP_DAMPING = 78
// Line width follows speed, like a nib: slow is heavy, fast is light.
export const MAX_WIDTH = 3.6
export const MIN_WIDTH = 1.1
export const SPEED_FOR_MIN = 1800
export const WIDTH_EASE = 0.08
// A new point is laid down once the tip has moved this far.
export const MIN_GAP = 0.6
// Strokes start and end thin, over this many points.
export const TAPER = 7
export const CLEAR_MS = 420
// Ballpoint blue. In dark mode the canvas is inverted and hue-rotated, which
// keeps it blue and makes it light.
export const INK = '#1e3a8a'

export interface Point {
  x: number
  y: number
  w: number
}

export type Stroke = Point[]

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

/** Width at point i of a stroke, thinned at both ends. */
export function taperedWidth(stroke: Stroke, i: number, open: boolean): number {
  const n = stroke.length
  const start = Math.min(1, (i + 1) / TAPER)
  const end = open ? 1 : Math.min(1, (n - i) / TAPER)
  return stroke[i]!.w * (0.35 + 0.65 * Math.min(start, end))
}

/** Adds a quad to the path, wound the same way as `arc`, so one fill unions them. */
function quad(ctx: CanvasRenderingContext2D, pts: number[]): void {
  let area = 0
  for (let k = 0; k < 8; k += 2) {
    const j = (k + 2) % 8
    area += pts[k]! * pts[j + 1]! - pts[j]! * pts[k + 1]!
  }
  const order = area >= 0 ? [0, 2, 4, 6] : [6, 4, 2, 0]
  ctx.moveTo(pts[order[0]!]!, pts[order[0]! + 1]!)
  for (let k = 1; k < 4; k++) {
    ctx.lineTo(pts[order[k]!]!, pts[order[k]! + 1]!)
  }
  ctx.closePath()
}

/**
 * Draws points [from, to) of a stroke as rounded segments, filled as one
 * shape so the joins don't show seams.
 */
export function paint(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  from: number,
  to: number,
  open: boolean,
): void {
  ctx.beginPath()
  for (let i = Math.max(from, 0); i < to; i++) {
    const p = stroke[i]!
    // A lone dot gets a little more ink than a taper would give it.
    const w
      = stroke.length === 1 && !open ? p.w * 0.8 : taperedWidth(stroke, i, open)
    if (i > 0) {
      const q = stroke[i - 1]!
      const qw = taperedWidth(stroke, i - 1, open)
      const dx = p.x - q.x
      const dy = p.y - q.y
      const len = Math.hypot(dx, dy) || 1
      const nx = -dy / len
      const ny = dx / len
      quad(ctx, [
        q.x + (nx * qw) / 2,
        q.y + (ny * qw) / 2,
        p.x + (nx * w) / 2,
        p.y + (ny * w) / 2,
        p.x - (nx * w) / 2,
        p.y - (ny * w) / 2,
        q.x - (nx * qw) / 2,
        q.y - (ny * qw) / 2,
      ])
    }
    ctx.moveTo(p.x + w / 2, p.y)
    ctx.arc(p.x, p.y, w / 2, 0, Math.PI * 2)
  }
  ctx.fill()
}

/** The signature as standalone SVG, one filled outline per stroke. */
export function toSvg(strokes: Stroke[], width: number, height: number): string {
  const paths = strokes
    .map((stroke) => {
      if (stroke.length === 1) {
        const [p] = stroke as [Point]
        return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(p.w * 0.4).toFixed(2)}"/>`
      }
      const left: string[] = []
      const right: string[] = []
      for (let i = 0; i < stroke.length; i++) {
        const p = stroke[i]!
        const q = stroke[Math.max(i - 1, 0)]!
        const r = stroke[Math.min(i + 1, stroke.length - 1)]!
        const dx = r.x - q.x
        const dy = r.y - q.y
        const len = Math.hypot(dx, dy) || 1
        const w = taperedWidth(stroke, i, false) / 2
        left.push(
          `${(p.x - (dy / len) * w).toFixed(1)} ${(p.y + (dx / len) * w).toFixed(1)}`,
        )
        right.push(
          `${(p.x + (dy / len) * w).toFixed(1)} ${(p.y - (dx / len) * w).toFixed(1)}`,
        )
      }
      return `<path d="M${left.join('L')}L${right.reverse().join('L')}Z"/>`
    })
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(width)} ${Math.round(height)}" fill="${INK}">${paths}</svg>`
}
