/** How much the loupe magnifies, and its size in px. */
export const ZOOM = 3
export const LOUPE = 136
export const DRAW_EASE: [number, number, number, number] = [0.6, 0, 0.3, 1]

export interface ContactFrame {
  /** A 3:2 image. */
  src: string
  alt: string
  /** Where this frame sits in the shot, 0 to 1. Frames from one scene differ a little. */
  x?: number
  y?: number
  /** 1 shows the whole image. */
  zoom?: number
}

export type Mark = 'pick' | 'reject'

function unsplash(id: string): string {
  return `https://images.unsplash.com/photo-${id}?w=900&h=600&fit=crop&auto=format&q=75`
}

const LAKE = unsplash('1501785888041-af3ef285b470')
const RIDGE = unsplash('1506905925346-21bda4d32df4')
const FOG = unsplash('1470071459604-3b5ec3a7fe05')
const PINES = unsplash('1441974231531-c6227db76b6e')
const VALLEY = unsplash('1469474968028-56623f02e42e')
const PORTRAIT = unsplash('1534528741775-53994a69daeb')

export const DEMO_FRAMES: ContactFrame[] = [
  { src: LAKE, alt: 'Lake under mountains, wide', zoom: 1 },
  {
    src: LAKE,
    alt: 'Lake under mountains, closer',
    zoom: 1.25,
    x: 0.4,
    y: 0.6,
  },
  { src: FOG, alt: 'Hills in fog', zoom: 1 },
  { src: FOG, alt: 'Hills in fog, tighter', zoom: 1.3, x: 0.7, y: 0.5 },
  { src: PORTRAIT, alt: 'Portrait, head and shoulders', zoom: 1, y: 0.3 },
  { src: PORTRAIT, alt: 'Portrait, eyes closed in', zoom: 1.5, x: 0.5, y: 0.3 },
  { src: RIDGE, alt: 'Ridge line at dusk', zoom: 1 },
  { src: RIDGE, alt: 'Ridge line, the far peaks', zoom: 1.35, x: 0.85, y: 0.4 },
  { src: PINES, alt: 'Pine forest, looking up', zoom: 1 },
  {
    src: PINES,
    alt: 'Pine forest, light through trunks',
    zoom: 1.3,
    x: 0.3,
    y: 0.7,
  },
  { src: VALLEY, alt: 'Valley road', zoom: 1 },
  { src: VALLEY, alt: 'Valley road, the bend', zoom: 1.4, x: 0.6, y: 0.75 },
]

/** A small seeded random, so every frame keeps its own wobble. */
function seeded(seed: number): () => number {
  let s = seed * 9301 + 49_297
  return () => {
    s = (s * 9301 + 49_297) % 233_280
    return s / 233_280
  }
}

/**
 * A china-marker loop: a lopsided ellipse that runs past where it started,
 * drawn in a 100 x 100 box stretched over the frame.
 */
export function loopPath(seed: number): string {
  const rand = seeded(seed + 1)
  const start = -2.2 + rand() * 0.6
  const sweep = Math.PI * 2 + 0.35 + rand() * 0.3
  const tilt = (rand() - 0.5) * 0.12
  const steps = 56
  const points: string[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const a = start + sweep * t
    // The hand drifts outward as it goes round, so the ends don't meet.
    const grow = 1 + t * 0.06
    const wobble = 1 + Math.sin(a * 3 + seed) * 0.015
    const rx = 52 * grow * wobble
    const ry = 55 * grow * wobble
    const x = 50 + Math.cos(a) * rx - Math.sin(a) * ry * tilt
    const y = 50 + Math.sin(a) * ry + Math.cos(a) * rx * tilt
    points.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`)
  }
  return points.join(' ')
}

/** Image layer for a frame: the shot, framed and zoomed. */
export function frameStyle(frame: ContactFrame): Record<string, string> {
  return {
    backgroundImage: `url("${frame.src}")`,
    backgroundSize: `${(frame.zoom ?? 1) * 100}%`,
    backgroundPosition: `${(frame.x ?? 0.5) * 100}% ${(frame.y ?? 0.5) * 100}%`,
  }
}

export interface Lens {
  frame: ContactFrame
  /** Loupe center, in the sheet's px. */
  left: number
  top: number
  /** Background for the loupe. */
  size: string
  position: string
}

/** What the loupe shows over `frame`, for a pointer at (px, py) in it. */
export function lensFor(
  frame: ContactFrame,
  rect: DOMRect,
  px: number,
  py: number,
): Pick<Lens, 'size' | 'position'> {
  const zoom = frame.zoom ?? 1
  const w = rect.width * zoom
  const h = rect.height * zoom
  const ix = px - (rect.width - w) * (frame.x ?? 0.5)
  const iy = py - (rect.height - h) * (frame.y ?? 0.5)
  return {
    size: `${w * ZOOM}px ${h * ZOOM}px`,
    position: `${LOUPE / 2 - ix * ZOOM}px ${LOUPE / 2 - iy * ZOOM}px`,
  }
}

export function nextMark(mark: Mark | undefined): Mark | undefined {
  if (!mark)
    return 'pick'
  return mark === 'pick' ? 'reject' : undefined
}
