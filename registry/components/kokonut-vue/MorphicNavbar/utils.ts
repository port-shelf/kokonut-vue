/** Pure layout helpers for MorphicNavbar: where each link sits for a given split. */

/** Gap opened on each side of the active link, in px. */
export const SPLIT = 8
/** Gap a hovered link opens around itself, in px. */
export const HOVER_SPLIT = 2
export const CHEVRON_SIZE = 36
export const CHEVRON_GAP = 4

export const round2 = (v: number): number => Math.round(v * 100) / 100
export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))

export function matchesPath(path: string, current: string): boolean {
  return path === current || (path !== '/' && current.startsWith(`${path}/`))
}

/** The longest item path that matches, so "/docs/a" beats "/docs". */
export function findItemPath(paths: string[], current: string | null): string | undefined {
  let match: string | undefined
  for (const path of paths) {
    if (current && matchesPath(path, current) && (!match || path.length > match.length))
      match = path
  }
  return match
}

/** How much link `k` is "the split one" when the split sits at `focus`. */
const bump = (focus: number, k: number): number => Math.max(0, 1 - Math.abs(focus - k))

/**
 * x offset of every link for a split centred on `focus`, which may be
 * fractional while scrubbing. Offsets are centred so the bar grows evenly on
 * both sides.
 */
export function splitOffsets(count: number, focus: number, hover: number | null): number[] {
  const cumulative = [0]
  let total = 0
  for (let joint = 0; joint < count - 1; joint++) {
    let gap = SPLIT * Math.max(bump(focus, joint), bump(focus, joint + 1))
    const hoverJoint = hover !== null && hover !== Math.round(focus) && (joint === hover - 1 || joint === hover)
    if (hoverJoint)
      gap = Math.max(gap, HOVER_SPLIT)
    total += gap
    cumulative.push(total)
  }
  return cumulative.map(x => round2(x - total / 2))
}

export interface BarLayout {
  centers: number[]
  widths: number[]
  rowWidth: number
}

/**
 * Folded: the active link slides to the middle with the chevron beside it,
 * the rest tuck in behind it.
 */
export function foldedOffsets(layout: BarLayout, active: number): { xs: number[], chevron: number } {
  const { centers, widths, rowWidth } = layout
  const activeWidth = widths[active] ?? 0
  const groupWidth = activeWidth + CHEVRON_GAP + CHEVRON_SIZE
  const activeCenter = rowWidth / 2 - groupWidth / 2 + activeWidth / 2
  const xs = centers.map(center => round2(activeCenter - center))
  const chevron = round2(activeCenter + activeWidth / 2 + CHEVRON_GAP + CHEVRON_SIZE / 2)
  return { xs, chevron }
}

/** Fractional link index under a row-local x, from the links' centres. */
export function indexAt(centers: number[], x: number): number {
  const last = centers.length - 1
  if (last <= 0 || x <= (centers[0] ?? 0))
    return 0
  for (let k = 0; k < last; k++) {
    const a = centers[k] ?? 0
    const b = centers[k + 1] ?? a
    if (x < b)
      return k + (x - a) / Math.max(1, b - a)
  }
  return last
}

/** A square patch that hides a rounded corner while the neighbour touches. */
export function capScale(gap: number, fold: number): string {
  return `scaleX(${round2(clamp(1 - gap / 1.5, 0, 1) * (1 - clamp(fold * 4, 0, 1)))})`
}
