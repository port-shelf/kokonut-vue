// Pure helpers for the Spoiler speck field: layout, motion and painting.

// Specks per square pixel of hidden text. About one every 6px², like the
// grain on a scratch card, so even one short word reads as a solid patch.
const DENSITY = 1 / 6
const MAX_SPECKS = 2400
// How far a speck wanders, in px per second, while it shimmers in place.
const DRIFT = 7
// The reveal wave crosses the whole spoiler in this long, whatever its size.
export const WAVE_MS = 520
// Once the wave passes a speck it is thrown out and fades over this long.
const FADE_MS = 360
const THROW = 70

export interface Speck {
  x: number
  y: number
  vx: number
  vy: number
  /** Where in its twinkle the speck is, 0 to 1. */
  phase: number
  /** Twinkles per second. */
  rate: number
  size: number
  /** The rectangle (one per line) the speck is kept inside. */
  box: number
  /** When the reveal wave reached it, in ms; 0 while hidden. */
  hit: number
}

export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

export interface Frame {
  now: number
  dt: number
  wave: { x: number, y: number } | null
  radius: number
  boxes: Box[]
  reduced: boolean
}

/** How far the wave has to travel from where it started to clear it all. */
export function farthestCorner(at: { x: number, y: number }, w: number, h: number): number {
  return Math.max(
    Math.hypot(at.x, at.y),
    Math.hypot(w - at.x, at.y),
    Math.hypot(at.x, h - at.y),
    Math.hypot(w - at.x, h - at.y),
  )
}

function union(rects: DOMRect[]): Box {
  return {
    left: Math.min(...rects.map(r => r.left)),
    top: Math.min(...rects.map(r => r.top)),
    right: Math.max(...rects.map(r => r.right)),
    bottom: Math.max(...rects.map(r => r.bottom)),
  }
}

/**
 * Puts the canvas over the text and returns each line's box inside it.
 * An inline element split over lines has no single box to position a
 * canvas against, and browsers disagree on where its absolute children
 * go. So the canvas is parked at 0,0, measured, then moved by the
 * difference: it lands on the text's bounding box whatever the browser.
 */
export function fitCanvas(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  text: HTMLElement,
): { width: number, height: number, boxes: Box[] } | null {
  const lines = Array.from(text.getClientRects())
  if (lines.length === 0) {
    return null
  }
  const bounds = union(lines)
  canvas.style.left = '0px'
  canvas.style.top = '0px'
  const origin = canvas.getBoundingClientRect()
  canvas.style.left = `${bounds.left - origin.left}px`
  canvas.style.top = `${bounds.top - origin.top}px`

  const width = bounds.right - bounds.left
  const height = bounds.bottom - bounds.top
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  const boxes: Box[] = lines.map(r => ({
    left: r.left - bounds.left,
    top: r.top - bounds.top,
    right: r.right - bounds.left,
    bottom: r.bottom - bounds.top,
  }))
  return { width, height, boxes }
}

/** Draws every speck still showing; returns how many there were. */
export function paint(ctx: CanvasRenderingContext2D, specks: Speck[], frame: Frame): number {
  let alive = 0
  for (const s of specks) {
    const alpha = step(s, frame)
    if (alpha > 0) {
      alive++
      ctx.globalAlpha = alpha
      ctx.fillRect(s.x, s.y, s.size, s.size)
    }
  }
  ctx.globalAlpha = 1
  return alive
}

export const easeOut = (t: number): number => 1 - (1 - t) ** 3

export function makeSpecks(boxes: Box[]): Speck[] {
  const specks: Speck[] = []
  const area = boxes.reduce(
    (sum, box) => sum + (box.right - box.left) * (box.bottom - box.top),
    0,
  )
  const scale = Math.min(1, MAX_SPECKS / Math.max(1, area * DENSITY))
  boxes.forEach((box, index) => {
    const width = box.right - box.left
    const height = box.bottom - box.top
    const count = Math.round(width * height * DENSITY * scale)
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2
      const speed = DRIFT * (0.3 + Math.random() * 0.7)
      specks.push({
        x: box.left + Math.random() * width,
        y: box.top + Math.random() * height,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        phase: Math.random(),
        rate: 0.35 + Math.random() * 0.9,
        size: Math.random() < 0.18 ? 1.5 : 1,
        box: index,
        hit: 0,
      })
    }
  })
  return specks
}

/** Moves one speck a frame on; returns its opacity, 0 once it has faded. */
function step(s: Speck, { now, dt, wave, radius, boxes, reduced }: Frame): number {
  if (wave && !s.hit && Math.hypot(s.x - wave.x, s.y - wave.y) <= radius) {
    s.hit = now
    const dx = s.x - wave.x
    const dy = s.y - wave.y
    const length = Math.hypot(dx, dy) || 1
    const push = THROW * (0.5 + Math.random())
    s.vx += (dx / length) * push
    s.vy += (dy / length) * push
  }
  const fade = s.hit ? 1 - (now - s.hit) / FADE_MS : 1
  if (fade <= 0) {
    return 0
  }
  if (!reduced || s.hit) {
    s.x += s.vx * dt
    s.y += s.vy * dt
    s.phase = (s.phase + s.rate * dt) % 1
  }
  // Until it's hit, a speck bounces around inside its own line.
  const box = s.hit ? undefined : boxes[s.box]
  if (box) {
    if (s.x < box.left || s.x > box.right) {
      s.vx = -s.vx
      s.x = Math.min(box.right, Math.max(box.left, s.x))
    }
    if (s.y < box.top || s.y > box.bottom) {
      s.vy = -s.vy
      s.y = Math.min(box.bottom, Math.max(box.top, s.y))
    }
  }
  // Each speck twinkles between faint and full, out of step with the
  // others, so the patch shimmers instead of flashing.
  const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(s.phase * Math.PI))
  return twinkle * fade * 0.9
}
