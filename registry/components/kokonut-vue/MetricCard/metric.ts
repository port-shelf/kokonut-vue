// Chart maths and demo data for MetricCard, ported from Kokonut UI's metric-card.

export interface MetricPoint {
  /** YYYY-MM-DD */
  date: string
  /** One value per segment, in the order of `segments`. */
  parts: number[]
}

export interface MetricEvent {
  /** YYYY-MM-DD */
  date: string
  label: string
}

export interface Span {
  lo: number
  hi: number
}

export interface Shape {
  current: number[]
  previous: number[]
}

export interface Paths {
  current: string
  previous: string
}

// The chart's drawing box; it stretches to the card's width.
export const W = 400
export const H = 120
export const PAD_Y = 10
// Every period is resampled to this many points, so one shape can morph
// into another.
export const SAMPLES = 90
export const MORPH_MS = 420
export const DAY = 86_400_000
export const SNAP_PX = 6
export const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

// Swatches for the breakdown, darkest first.
export const SWATCHES = [
  'bg-zinc-900 dark:bg-zinc-100',
  'bg-zinc-400 dark:bg-zinc-500',
  'bg-zinc-200 dark:bg-zinc-700',
  'bg-zinc-300 dark:bg-zinc-600',
]

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

export const sum = (values: number[]): number => values.reduce((s, v) => s + v, 0)

// Seeded, so server and browser draw the same chart.
function demoData(days: number, end: string): MetricPoint[] {
  let seed = 42
  const random = (): number => {
    seed = (seed * 16_807) % 2_147_483_647
    return seed / 2_147_483_647
  }
  const last = Date.parse(`${end}T00:00:00Z`)
  const out: MetricPoint[] = []
  let plans = 820
  let usage = 380
  for (let i = 0; i < days; i++) {
    const t = last - (days - 1 - i) * DAY
    const weekday = new Date(t).getUTCDay()
    const weekend = weekday === 0 || weekday === 6
    plans += 1.6 + (random() - 0.5) * 9
    // New pricing lifts plans for good.
    if (i === days - 12)
      plans *= 1.09
    usage += 0.9 + (random() - 0.5) * 14
    const promo = i >= days - 27 && i <= days - 22
    const services = 150 * (promo ? 2.1 : 1) * (0.7 + random() * 0.6)
    out.push({
      date: new Date(t).toISOString().slice(0, 10),
      parts: [
        Math.round(plans * (0.97 + random() * 0.06)),
        Math.round(usage * (weekend ? 0.72 : 1) * (0.9 + random() * 0.2)),
        Math.round(services * (weekend ? 0.5 : 1)),
      ],
    })
  }
  return out
}

export const DEFAULT_DATA = demoData(180, '2026-10-14')
export const DEFAULT_EVENTS: MetricEvent[] = [
  { date: DEFAULT_DATA[180 - 27].date, label: 'Fall promo' },
  { date: DEFAULT_DATA[180 - 12].date, label: 'New pricing' },
]

export function formatDay(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export function formatShort(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

/** Linear resample of `values` to `count` evenly spaced points. */
function resample(values: number[], count: number): number[] {
  // Too little history (no previous period yet): a flat line on the floor.
  if (values.length === 0)
    return Array.from<number>({ length: count }).fill(0)
  const out = Array.from<number>({ length: count })
  for (let i = 0; i < count; i++) {
    const at = (i / (count - 1)) * (values.length - 1)
    const lo = Math.floor(at)
    const hi = Math.min(values.length - 1, lo + 1)
    out[i] = values[lo] + (values[hi] - values[lo]) * (at - lo)
  }
  return out
}

export const yOf = (height: number): number => PAD_Y + (1 - height) * (H - PAD_Y * 2)

/** Heights 0..1 to an SVG path, smoothed with a Catmull-Rom spline. */
export function toPath(heights: number[]): string {
  if (heights.length === 0)
    return ''
  const pts = heights.map((h, i) => [
    (i / Math.max(1, heights.length - 1)) * W,
    yOf(h),
  ])
  let d = `M${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += `C${c1x.toFixed(2)} ${c1y.toFixed(2)} ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`
  }
  return d
}

/** The line closed down to the baseline. */
export const toArea = (line: string): string => `${line}L${W} ${H}L0 ${H}Z`

/** One period's numbers and its shape, for the whole metric or one segment. */
export function buildPeriod(data: MetricPoint[], days: number, focus: number | null): {
  current: MetricPoint[]
  previous: MetricPoint[]
  now: number[]
  before: number[]
  shape: Shape
  paths: Paths
  norm: (v: number) => number
} {
  const current = data.slice(-days)
  const previous = data.slice(-days * 2, -days)
  const pick = (p: MetricPoint): number =>
    focus === null ? sum(p.parts) : (p.parts[focus] ?? 0)
  const now = current.map(pick)
  const before = previous.map(pick)
  const all = [...now, ...before]
  const lo = Math.min(...all) * 0.85
  const hi = Math.max(...all) * 1.04
  const norm = (v: number): number => (v - lo) / (hi - lo || 1)
  return {
    current,
    previous,
    now,
    before,
    // Resampled to a common length for morphing between views.
    shape: {
      current: resample(now.map(norm), SAMPLES),
      previous: resample(before.map(norm), SAMPLES),
    },
    // Drawn through the real days once it lands, so the dots sit on it.
    paths: {
      current: toPath(now.map(norm)),
      previous: toPath(before.map(norm)),
    },
    norm,
  }
}

export type Period = ReturnType<typeof buildPeriod>

/** Sum of `values` over a span of days, or all of them. */
function total(values: number[], span: Span | null): number {
  return sum(span ? values.slice(span.lo, span.hi + 1) : values)
}

/** Each segment's share of the span. */
export function breakdown(points: MetricPoint[], span: Span | null, count: number): number[] {
  const parts = Array.from<number>({ length: count }).fill(0)
  const days = span ? points.slice(span.lo, span.hi + 1) : points
  for (const point of days) {
    for (let i = 0; i < count; i++)
      parts[i] += point.parts[i] ?? 0
  }
  return parts
}

export function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

/** A range once the drag covers two days or more, else the cursor's day. */
export function spanOf(
  range: { a: number, b: number } | null,
  cursor: number | null,
  last: number,
): { span: Span | null, ranged: boolean } {
  if (range && range.a !== range.b) {
    return {
      span: { lo: Math.min(range.a, range.b), hi: Math.max(range.a, range.b) },
      ranged: true,
    }
  }
  if (cursor !== null && cursor <= last)
    return { span: { lo: cursor, hi: cursor }, ranged: false }
  return { span: null, ranged: false }
}

/** What the card reads: a range, one day, or the whole period. */
export function readOf(
  info: Period,
  span: Span | null,
  ranged: boolean,
  period: number,
  events: MetricEvent[],
): {
  day: MetricPoint | undefined
  twin: MetricPoint | undefined
  value: number
  delta: number
  event: MetricEvent | undefined
  caption: string
} {
  const day = span && !ranged ? info.current[span.lo] : undefined
  const twin = span && !ranged ? info.previous[span.lo] : undefined
  const value = total(info.now, span)
  const compare = total(info.before, span)
  const event = day ? events.find(e => e.date === day.date) : undefined
  let caption = `vs previous ${period} days`
  if (ranged && span) {
    const days = span.hi - span.lo + 1
    caption = `${formatShort(info.current[span.lo].date)} – ${formatShort(info.current[span.hi].date)} vs prior ${days} days`
  }
  else if (day) {
    caption = `${formatDay(day.date)} vs ${formatShort(twin?.date ?? day.date)}`
  }
  return {
    day,
    twin,
    value,
    delta: compare ? (value - compare) / compare : 0,
    event,
    caption,
  }
}

/** Arrow keys walk the days; with Shift they stretch a range from the cursor. */
export function keyStep(key: string, last: number): number | undefined {
  const moves: Record<string, number> = {
    ArrowLeft: -1,
    ArrowRight: 1,
    Home: -last,
    End: last,
  }
  return moves[key]
}
