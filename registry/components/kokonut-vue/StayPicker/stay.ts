export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const DAY_MS = 86_400_000
export const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
/** Height of one week row, in px. The pill is drawn in the same units. */
export const ROW = 52

export interface Night {
  price: number
  /** Sold out: you can't sleep here this night, but you can check out. */
  blocked?: boolean
}

export interface Segment {
  row: number
  from: number
  to: number
  roundLeft: boolean
  roundRight: boolean
}

export const ARROW_STEP: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
}

/** Days since 1970, so ranges can cross months. */
export const dayOf = (y: number, m: number, d: number): number => Date.UTC(y, m, d) / DAY_MS

export function isoOf(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10)
}

export function shortDate(day: number): string {
  const date = new Date(day * DAY_MS)
  return `${MONTHS[date.getUTCMonth()].slice(0, 3)} ${date.getUTCDate()}`
}

/** Seeded so the server and the browser price the same night the same way. */
export function demoNight(iso: string): Night {
  const [y, m, d] = iso.split('-').map(Number)
  const day = dayOf(y, m - 1, d)
  let seed = (day * 7919) % 2_147_483_647
  seed = (seed * 16_807) % 2_147_483_647
  const weekday = (new Date(day * DAY_MS).getUTCDay() + 6) % 7
  const weekend = weekday === 4 || weekday === 5
  const price = 150 + (weekend ? 45 : 0) + (seed % 7) * 8
  return { price, blocked: seed % 11 === 0 }
}

/**
 * Where a stay from `from` can end if you aim for `to`: it can't run
 * through a sold-out night, and it can't be shorter than the minimum.
 */
export function settleStay(
  from: number,
  to: number,
  minNights: number,
  blocked: (day: number) => boolean | undefined,
): { end: number | null, note: string | null } {
  let end = to
  let note: string | null = null
  for (let d = from; d < to; d++) {
    if (blocked(d)) {
      end = d
      note = `Sold out from ${shortDate(d)}`
      break
    }
  }
  if (end - from >= minNights) {
    return { end, note }
  }
  for (let d = from; d < from + minNights; d++) {
    if (blocked(d)) {
      return {
        end: null,
        note: `${minNights}-night minimum, and ${shortDate(d)} is sold out`,
      }
    }
  }
  return {
    end: from + minNights,
    note:
      to - from < minNights
        ? `${minNights}-night minimum, so we added a night`
        : note,
  }
}

/**
 * One row of the pill as a clip over a full-width bar, so it grows and
 * shrinks on the GPU. Ends are round only where the stay starts or stops.
 */
export function clipFor(s: Segment): string {
  const left = (s.from / 7) * 100
  const right = 100 - ((s.to + 1) / 7) * 100
  const l = s.roundLeft ? '22px' : '0px'
  const r = s.roundRight ? '22px' : '0px'
  return `inset(0% ${right}% 0% ${left}% round ${l} ${r} ${r} ${l})`
}

/** The stay, cut into one segment per week row it crosses. */
export function segmentsFor(
  start: number | null,
  end: number | null,
  first: number,
  daysIn: number,
  lead: number,
): Segment[] {
  const segments: Segment[] = []
  if (start === null || end === null) {
    return segments
  }
  const a = Math.max(start, first)
  const b = Math.min(end, first + daysIn - 1)
  const ia = a - first + lead
  const ib = b - first + lead
  // The stay is outside this month.
  if (a > b) {
    return segments
  }
  for (let row = Math.floor(ia / 7); row <= Math.floor(ib / 7); row++) {
    const from = Math.max(ia, row * 7)
    const to = Math.min(ib, row * 7 + 6)
    segments.push({
      row,
      from: from % 7,
      to: to % 7,
      roundLeft: from === ia && a === start,
      roundRight: to === ib && b === end,
    })
  }
  return segments
}

export function summaryFor(start: number | null, end: number | null): string {
  if (start === null) {
    return 'Pick a check-in night'
  }
  if (end === null) {
    return `Check-in ${shortDate(start)}. Now pick check-out`
  }
  return `${shortDate(start)} – ${shortDate(end)} · ${end - start} nights`
}

export function dayTone(edge: boolean, blocked: boolean | undefined): string {
  if (edge) {
    return ''
  }
  return blocked
    ? 'text-zinc-400 line-through decoration-zinc-300 dark:text-zinc-600 dark:decoration-zinc-700'
    : 'text-zinc-900 dark:text-zinc-100'
}

export function priceTone(edge: boolean, cheap: boolean): string {
  if (edge) {
    // Upstream's dark-mode zinc-900/60 on zinc-100 was 4.49:1; /65 clears 4.5:1.
    return 'text-white/70 dark:text-zinc-900/65'
  }
  // Upstream's emerald-600 (3.77:1) and zinc-400 / dark zinc-500 (2.56:1 / 4.12:1)
  // prices fell under 4.5:1. They also sit on the zinc-100 stay pill, where
  // zinc-500 is only 4.40:1, so the plain prices read at zinc-600.
  return cheap
    ? 'text-emerald-700 dark:text-emerald-400'
    : 'text-zinc-600 dark:text-zinc-400'
}
