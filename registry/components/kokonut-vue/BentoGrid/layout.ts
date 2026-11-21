import type { WidgetGridItem, WidgetLayoutItem, WidgetSize } from '.'

export const COLUMNS = 6
export const NARROW_COLUMNS = 2
export const MIN_SPAN = 2
export const GAP = 12
/** Matches the `@xl/wg` container query (36rem). */
export const NARROW_BELOW = 576
export const LONG_PRESS_MS = 350
export const PRESS_SLOP = 8
export const SIZE_LABEL: Record<WidgetSize, string> = {
  s: 'small',
  m: 'medium',
  l: 'large',
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface DragState {
  id: string
  mode: 'pointer' | 'keyboard'
  /** The pointer holding the cell; other fingers are ignored. */
  pointerId: number
  grabX: number
  grabY: number
  lastX: number
  lastY: number
  lastT: number
  skipId: string | null
  snapshot: WidgetLayoutItem[]
}

export interface PressState {
  id: string
  pointerId: number
  startX: number
  startY: number
  x: number
  y: number
  timer: number
}

/** Maps a column span to the widget layout it shows. */
export function sizeForSpan(span: number, narrow = false): WidgetSize {
  if (narrow) {
    return span <= MIN_SPAN ? 's' : 'm'
  }
  if (span <= 2) {
    return 's'
  }
  return span <= 4 ? 'm' : 'l'
}

export function clampSpan(span: number): number {
  return Math.min(COLUMNS, Math.max(MIN_SPAN, Math.round(span)))
}

/** In the 2-column layout, small widgets take one column, the rest both. */
export function narrowSpan(span: number): 1 | 2 {
  return span <= MIN_SPAN ? 1 : 2
}

export function normalizeLayout(
  layout: WidgetLayoutItem[],
  items: WidgetGridItem[],
): WidgetLayoutItem[] {
  const known = new Set(items.map(item => item.id))
  const seen = new Set<string>()
  const out: WidgetLayoutItem[] = []
  for (const entry of layout) {
    if (known.has(entry.id) && !seen.has(entry.id)) {
      seen.add(entry.id)
      out.push({ id: entry.id, span: clampSpan(entry.span) })
    }
  }
  for (const item of items) {
    if (!seen.has(item.id)) {
      out.push({ id: item.id, span: clampSpan(item.defaultSpan ?? MIN_SPAN) })
    }
  }
  return out
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const next = list.slice()
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

export function contains(rect: Rect, x: number, y: number): boolean {
  return (
    x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h
  )
}
