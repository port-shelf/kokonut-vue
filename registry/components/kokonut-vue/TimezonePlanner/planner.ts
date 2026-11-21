// Pure date, geometry and scheduling logic for the Time Zone Planner, ported unchanged from Kokonut UI's timezone-planner.

export const DAY = 1440
export const STEP = 15
export const MIN_DURATION = 30
export const MAX_DURATION = 480
// Local hours that count as asleep, whatever the working day is.
export const NIGHT_FROM = 22
export const NIGHT_TO = 7
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']
export const DIGIT = /\d/
const OFFSET = /GMT([+-])(\d{1,2})(?::?(\d{2}))?/
export const NON_WORD = /[^a-z0-9]/gi
export const GLIDE = { type: 'spring', duration: 0.5, bounce: 0.15 } as const
export const TAU = Math.PI * 2

// Dial geometry, in viewBox units.
export const SIZE = 340
export const C = SIZE / 2
export const R_OUT = 134
export const R_IN = 60
export const RING_GAP = 4
export const WEDGE_IN = R_IN - 7
export const WEDGE_OUT = R_OUT + 6
export const LABEL_R = 160
export const HOURS = Array.from({ length: 24 }, (_, hour) => hour)
/** How far past a wedge edge (in viewBox units) still grabs that edge. */
export const EDGE_REACH = 13
/** Flick projection: how far the wedge coasts on release, in seconds of its speed. */
export const COAST = 0.14

export interface PlannerPerson {
  id: string
  name: string
  city: string
  /** IANA zone, such as "America/New_York". */
  timeZone: string
  /** Start of their working day, in local hours. */
  workStart?: number
  /** End of their working day, in local hours. */
  workEnd?: number
}

export interface PlannerSlot {
  start: Date
  end: Date
  /** Ids of the people for whom the whole slot is in working hours. */
  available: string[]
}

export type Status = 'working' | 'early' | 'late' | 'asleep'

export const STATUS_LABEL: Record<Status, string> = {
  working: 'Working',
  early: 'Early',
  late: 'Late',
  asleep: 'Asleep',
}

export const STATUS_TEXT: Record<Status, string> = {
  working: 'text-emerald-700 dark:text-emerald-400',
  early: 'text-zinc-500 dark:text-zinc-400',
  late: 'text-zinc-500 dark:text-zinc-400',
  asleep: 'text-zinc-500 dark:text-zinc-400',
}

export interface Day {
  /** Each person's offset from the first person, in minutes. */
  shifts: number[]
  /** Short labels such as "−9h" or "+3h30". */
  shiftLabels: string[]
  weekday: number
  label: string
  /** Minutes after midnight on your clock, when the day is today. */
  now: number | null
  /** The instant of midnight on your clock, for building Dates. */
  midnight: number
}

export interface Segment {
  from: number
  to: number
  kind: 'work' | 'night' | 'off'
}

export type Grab
  = | { mode: 'move', offset: number }
    | { mode: 'start', end: number }
    | { mode: 'end' }

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}
export const snap = (v: number): number => Math.round(v / STEP) * STEP
export const mod = (v: number, m: number): number => ((v % m) + m) % m
export const pad = (n: number): string => String(n).padStart(2, '0')
/** The shortest way round the dial from `from` to `to`, in minutes. */
export function turn(from: number, to: number): number {
  return mod(to - from + DAY / 2, DAY) - DAY / 2
}
const round = (n: number): number => Math.round(n * 100) / 100

export function clock(minutes: number): string {
  const m = mod(Math.round(minutes), DAY)
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
}

function offsetOf(timeZone: string, at: Date): number {
  const name
    = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
      .formatToParts(at)
      .find(part => part.type === 'timeZoneName')
      ?.value ?? 'GMT'
  const match = OFFSET.exec(name)
  if (!match) {
    return 0
  }
  const sign = match[1] === '-' ? -1 : 1
  return sign * (Number(match[2]) * 60 + Number(match[3] ?? 0))
}

function shiftLabel(shift: number): string {
  if (shift === 0) {
    return 'same time'
  }
  const sign = shift > 0 ? '+' : '−'
  const abs = Math.abs(shift)
  const minutes = abs % 60
  return `${sign}${Math.floor(abs / 60)}h${minutes ? pad(minutes) : ''}`
}

/** Wall-clock fields of an instant in a zone. */
function fieldsIn(timeZone: string, at: Date): { year: number, month: number, day: number, minutes: number, weekday: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    weekday: 'short',
    hourCycle: 'h23',
  }).formatToParts(at)
  const get = (type: string): string =>
    parts.find(part => part.type === type)?.value ?? '0'
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
    weekday: WEEKDAYS.indexOf(get('weekday')),
  }
}

export function buildDay(people: PlannerPerson[], date: Date, today: Date): Day {
  const ref = people[0]?.timeZone ?? 'UTC'
  const f = fieldsIn(ref, date)
  // Noon on the planned day, so the offsets are that day's (DST included).
  const noon = new Date(Date.UTC(f.year, f.month - 1, f.day, 12))
  const refOffset = offsetOf(ref, noon)
  const shifts = people.map(
    person => offsetOf(person.timeZone, noon) - refOffset,
  )
  const t = fieldsIn(ref, today)
  const sameDay = t.year === f.year && t.month === f.month && t.day === f.day
  return {
    shifts,
    shiftLabels: shifts.map(shiftLabel),
    weekday: f.weekday,
    label: new Intl.DateTimeFormat('en-US', {
      timeZone: ref,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(noon),
    now: sameDay ? t.minutes : null,
    midnight: Date.UTC(f.year, f.month - 1, f.day) - refOffset * 60_000,
  }
}

function kindAt(local: number, start: number, end: number): Segment['kind'] {
  const hour = mod(local, DAY) / 60
  if (hour >= start && hour < end) {
    return 'work'
  }
  if (hour >= NIGHT_FROM || hour < NIGHT_TO) {
    return 'night'
  }
  return 'off'
}

/** One person's ring, cut wherever their day changes kind. */
export function segmentsFor(person: PlannerPerson, shift: number): Segment[] {
  const start = person.workStart ?? 9
  const end = person.workEnd ?? 18
  const segments: Segment[] = []
  for (let m = 0; m < DAY; m += STEP) {
    const kind = kindAt(m + shift, start, end)
    const last = segments.at(-1)
    if (last && last.kind === kind) {
      last.to = m + STEP
    }
    else {
      segments.push({ from: m, to: m + STEP, kind })
    }
  }
  return segments
}

export function statusFor(
  person: PlannerPerson,
  shift: number,
  start: number,
  duration: number,
): Status {
  const workStart = (person.workStart ?? 9) * 60
  const workEnd = (person.workEnd ?? 18) * 60
  const local = start + shift
  const day = Math.floor(local / DAY) * DAY
  if (local >= day + workStart && local + duration <= day + workEnd) {
    return 'working'
  }
  const kind = kindAt(local, workStart / 60, workEnd / 60)
  if (kind === 'night') {
    return 'asleep'
  }
  return mod(local, DAY) < workStart ? 'early' : 'late'
}

/** Minutes of the slot that fall outside someone's working day. */
function outsideMinutes(
  person: PlannerPerson,
  shift: number,
  start: number,
  duration: number,
): number {
  let outside = 0
  const workStart = person.workStart ?? 9
  const workEnd = person.workEnd ?? 18
  for (let m = start; m < start + duration; m += STEP) {
    if (kindAt(m + shift, workStart, workEnd) !== 'work') {
      outside += STEP
    }
  }
  return outside
}

/** The slot that keeps the most people inside their working day. */
export function bestStart(
  people: PlannerPerson[],
  shifts: number[],
  duration: number,
): number {
  let best = 0
  let bestScore = Number.NEGATIVE_INFINITY
  for (let s = 0; s < DAY; s += STEP) {
    let score = 0
    people.forEach((person, i) => {
      const shift = shifts[i] ?? 0
      if (statusFor(person, shift, s, duration) === 'working') {
        score += 10_000
      }
      score -= outsideMinutes(person, shift, s, duration)
    })
    if (score > bestScore) {
      bestScore = score
      best = s
    }
  }
  return best
}

/** A point on the dial: minutes run clockwise from midnight at the top. */
export function polar(r: number, minutes: number): readonly [number, number] {
  const a = (minutes / DAY) * TAU
  return [round(C + r * Math.sin(a)), round(C - r * Math.cos(a))] as const
}

/** An annular slice between two radii and two times. */
export function slice(r0: number, r1: number, from: number, to: number): string {
  const span = to - from
  if (span >= DAY) {
    return `M ${C} ${C - r1} A ${r1} ${r1} 0 1 1 ${C} ${C + r1} A ${r1} ${r1} 0 1 1 ${C} ${C - r1} M ${C} ${C - r0} A ${r0} ${r0} 0 1 0 ${C} ${C + r0} A ${r0} ${r0} 0 1 0 ${C} ${C - r0} Z`
  }
  const large = span > DAY / 2 ? 1 : 0
  const [ax, ay] = polar(r1, from)
  const [bx, by] = polar(r1, to)
  const [cx, cy] = polar(r0, to)
  const [dx, dy] = polar(r0, from)
  return `M ${ax} ${ay} A ${r1} ${r1} 0 ${large} 1 ${bx} ${by} L ${cx} ${cy} A ${r0} ${r0} 0 ${large} 0 ${dx} ${dy} Z`
}

export function ringBounds(index: number, count: number): { outer: number, inner: number } {
  const width = (R_OUT - R_IN - RING_GAP * (count - 1)) / count
  const outer = R_OUT - index * (width + RING_GAP)
  return { outer, inner: outer - width }
}

export const KIND_BASE: Record<Segment['kind'], string> = {
  work: 'fill-emerald-500/20 dark:fill-emerald-400/20',
  off: 'fill-zinc-100 dark:fill-white/[0.05]',
  night: 'fill-zinc-200 dark:fill-white/[0.1]',
}

export const KIND_LIT: Record<Segment['kind'], string> = {
  work: 'fill-emerald-500 dark:fill-emerald-400',
  off: 'fill-zinc-300 dark:fill-zinc-600',
  night: 'fill-zinc-400 dark:fill-zinc-500',
}
