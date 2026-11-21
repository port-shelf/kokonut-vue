export const EASE_OUT = [0.23, 1, 0.32, 1] as const
/** Meetings start on the quarter hour. */
export const STEP = 15
/** Height of one minute on the day rail, in px. */
export const PX = 0.8
export const HATCH = 'repeating-linear-gradient(135deg, currentColor 0 1px, transparent 1px 6px)'

/** Minutes from midnight. */
export type Span = [number, number]

export interface SlotDay {
  /** YYYY-MM-DD */
  date: string
  /** Hours you can be booked, in minutes from midnight, in the guest's time. */
  open: Span
  /** Meetings already in the calendar. */
  busy: Span[]
}

export interface SlotHost {
  name: string
  title?: string
  city?: string
  /** Their clock minus yours, in minutes. */
  offset?: number
}

export const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

export function h(hours: number, minutes = 0): number {
  return hours * 60 + minutes
}

export function parse(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export function longDate(iso: string): string {
  const date = parse(iso)
  return `${WEEKDAY[date.getUTCDay()]}, ${MONTH[date.getUTCMonth()]} ${date.getUTCDate()}`
}

export function clock(minutes: number, suffix = true): string {
  const wrapped = ((minutes % 1440) + 1440) % 1440
  const hours = Math.floor(wrapped / 60)
  const mins = wrapped % 60
  const twelve = hours % 12 || 12
  const time = mins
    ? `${twelve}:${String(mins).padStart(2, '0')}`
    : `${twelve}`
  return suffix ? `${time}${hours >= 12 ? 'pm' : 'am'}` : time
}

/** "10:30 – 11am", dropping the first am/pm when both ends share it. */
export function range(start: number, minutes: number): string {
  const end = start + minutes
  const same = (start < h(12)) === (end <= h(12))
  return `${clock(start, !same)} – ${clock(end)}`
}

export function lengthLabel(minutes: number): string {
  return minutes < 60 ? `${minutes} min` : `${minutes / 60} hr`
}

/** Every quarter hour where the whole meeting fits. */
export function startsFor(day: SlotDay, minutes: number): number[] {
  const out: number[] = []
  for (let t = day.open[0]; t + minutes <= day.open[1]; t += STEP) {
    if (!day.busy.some(([a, b]) => t < b && t + minutes > a)) {
      out.push(t)
    }
  }
  return out
}

/** The start that fits closest to where the hand is. */
export function nearest(starts: number[], target: number): number | null {
  let best: number | null = null
  for (const s of starts) {
    if (best === null || Math.abs(s - target) < Math.abs(best - target)) {
      best = s
    }
  }
  return best
}

export function freeMinutes(day: SlotDay): number {
  const busy = day.busy.reduce(
    (sum, [a, b]) =>
      sum + Math.max(0, Math.min(b, day.open[1]) - Math.max(a, day.open[0])),
    0,
  )
  return day.open[1] - day.open[0] - busy
}

/** The "3½" under a day: whole and half hours read better than 4.25h. */
export function freeLabel(day: SlotDay): string {
  const halves = Math.floor(freeMinutes(day) / 30)
  return `${Math.floor(halves / 2) || ''}${halves % 2 ? '½' : ''}`
}
