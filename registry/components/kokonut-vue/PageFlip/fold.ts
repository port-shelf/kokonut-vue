import type { Component, CSSProperties, VNode } from 'vue'

/** What a page can hold: a component, a ready-made vnode, plain text, or `null` for blank paper. */
export type PageNode = Component | VNode | string | null

export interface Pt {
  x: number
  y: number
}

/** A page being turned: which way, by which corner, and where that corner is. */
export interface Turn {
  dir: 1 | -1
  /** The corner's resting point, in book pixels. */
  corner: Pt
  /** Where the corner is now. */
  at: Pt
}

/** Marks a layer that isn't drawn. */
export const HIDDEN = Symbol('hidden')

export interface Layers {
  left?: PageNode
  right?: PageNode
  /** The page being turned, on its own side. */
  turning?: PageNode
  /** What's printed on the back of the turning page. */
  back?: PageNode | typeof HIDDEN
}

/** Below this frame width (px), the book shows one page at a time. */
export const SINGLE_BELOW = 520
/** Corner the pointer has to be within (px) for the page to lift on hover. */
export const PEEK_ZONE = 64
/** How far a hovered corner lifts toward the pointer, at most (px). */
export const PEEK_MAX = 34
/** Pointer travel that turns a press into a drag (px). */
export const DRAG_SLOP = 4
export const TURN = { duration: 0.6, ease: [0.32, 0.72, 0, 1] } as const
export const SETTLE = { duration: 0.32, ease: [0.23, 1, 0.32, 1] } as const

/** Two pages open: the cover alone on the right, then pairs. */
export function twoPages(pages: PageNode[], spread: number, dir?: 1 | -1): Layers {
  const leftOf = (s: number): PageNode | undefined => (s > 0 ? pages[2 * s - 1] : undefined)
  const rightOf = (s: number): PageNode | undefined => pages[2 * s]
  if (!dir) {
    return { left: leftOf(spread), right: rightOf(spread) }
  }
  // While turning, what shows under the page is the next spread's.
  const target = spread + dir
  return dir === 1
    ? {
        left: leftOf(spread),
        right: rightOf(target),
        turning: rightOf(spread),
        back: leftOf(target),
      }
    : {
        left: leftOf(target),
        right: rightOf(spread),
        turning: leftOf(spread),
        back: rightOf(target),
      }
}

/**
 * One page at a time: a page turns off to the left with blank paper on its
 * back, and turning back brings the previous page in over the current one.
 */
export function onePage(pages: PageNode[], page: number, dir?: 1 | -1): Layers {
  if (dir === 1) {
    return { right: pages[page + 1], turning: pages[page], back: null }
  }
  if (dir === -1) {
    return { right: pages[page], back: pages[page - 1] ?? HIDDEN }
  }
  return { right: pages[page] }
}

/** How far to slide a closed book so its one page sits in the middle. */
export function centerShift({ left, right }: Layers): number {
  if (left === undefined) {
    return -0.25
  }
  return right === undefined ? 0.25 : 0
}

export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y })
export const dot = (a: Pt, b: Pt): number => a.x * b.x + a.y * b.y
export const len = (a: Pt): number => Math.hypot(a.x, a.y)
export function lerp(a: Pt, b: Pt, t: number): Pt {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  }
}

/** Keeps a point within `radius` of `center`. */
export function within(p: Pt, center: Pt, radius: number): Pt {
  const d = sub(p, center)
  const l = len(d)
  if (l <= radius) {
    return p
  }
  return { x: center.x + (d.x / l) * radius, y: center.y + (d.y / l) * radius }
}

/** The part of a polygon on one side of a line through `m` with normal `n`. */
function clipPolygon(poly: Pt[], m: Pt, n: Pt, keepNegative: boolean): Pt[] {
  const side = (p: Pt): number => {
    const d = dot(sub(p, m), n)
    return keepNegative ? -d : d
  }
  const out: Pt[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!
    const b = poly[(i + 1) % poly.length]!
    const da = side(a)
    const db = side(b)
    if (da >= 0) {
      out.push(a)
    }
    if ((da >= 0) !== (db >= 0)) {
      out.push(lerp(a, b, da / (da - db)))
    }
  }
  return out
}

function polygon(points: Pt[], dx: number): string {
  return points.length
    ? `polygon(${points.map(p => `${(p.x - dx).toFixed(2)}px ${p.y.toFixed(2)}px`).join(', ')})`
    : 'polygon(0 0)'
}

export interface FoldStyles {
  front: CSSProperties
  flap: CSSProperties
  /** How far through the turn, for the shadow. */
  progress: number
}

/**
 * Where everything goes for a corner at `at`: the fold is the line halfway
 * between the corner's rest and where it is now. The page keeps the spine
 * side, and the flap (its back) is mirrored across the fold.
 */
export function foldStyles(turn: Turn, w: number, h: number): FoldStyles | null {
  const x0 = turn.dir === 1 ? w : 0
  const page = [
    { x: x0, y: 0 },
    { x: x0 + w, y: 0 },
    { x: x0 + w, y: h },
    { x: x0, y: h },
  ]
  const d = sub(turn.at, turn.corner)
  const l = len(d)
  if (l < 0.5) {
    return null
  }
  const n = { x: d.x / l, y: d.y / l }
  const m = lerp(turn.corner, turn.at, 0.5)
  const front = clipPolygon(page, m, n, false)
  const flap = clipPolygon(page, m, n, true)
  // Reflection across the fold: X -> A X + b.
  const a = 1 - 2 * n.x * n.x
  const bc = -2 * n.x * n.y
  const dd = 1 - 2 * n.y * n.y
  const k = 2 * dot(m, n)
  const bx = k * n.x
  const by = k * n.y
  // The flap element sits at the page's spot; CSS moves it from there.
  const e = a * x0 + bx - x0
  const f = bc * x0 + by
  return {
    front: { clipPath: polygon(front, x0) },
    flap: {
      clipPath: polygon(flap, x0),
      transform: `matrix(${a}, ${bc}, ${bc}, ${dd}, ${e}, ${f})`,
    },
    progress: Math.min(1, l / (2 * w)),
  }
}
