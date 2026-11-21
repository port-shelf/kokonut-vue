export type FlightStatus = 'on-time' | 'delayed' | 'gate-change' | 'boarding'

export interface Flight {
  airline: string
  number: string
  from: { code: string, city: string, time: string }
  to: { code: string, city: string, time: string }
  date: string
  gate: string
  boards: string
  seat: string
  group: string
  passenger: string
  status: FlightStatus
  /** One line under the status, like "Delayed 25 min". */
  note?: string
}

export const EASE_OUT = [0.23, 1, 0.32, 1] as const
/** Radius of the notches on either side of the tear line, in px. */
export const NOTCH = 10

const BASE: Flight = {
  airline: 'Northwind',
  number: 'NW 214',
  from: { code: 'LIS', city: 'Lisbon', time: '10:40' },
  to: { code: 'CPH', city: 'Copenhagen', time: '15:05' },
  date: 'Thu, 12 Nov',
  gate: 'B12',
  boards: '10:05',
  seat: '14A',
  group: '2',
  passenger: 'Maya Chen',
  status: 'on-time',
}

export const DEMO: Flight[] = [
  BASE,
  {
    ...BASE,
    gate: 'B31',
    status: 'gate-change',
    note: 'Gate moved to B31, 6 min walk',
  },
  {
    ...BASE,
    gate: 'B31',
    boards: '10:30',
    from: { ...BASE.from, time: '11:05' },
    to: { ...BASE.to, time: '15:30' },
    status: 'delayed',
    note: 'Delayed 25 min, late inbound aircraft',
  },
  {
    ...BASE,
    gate: 'B31',
    boards: '10:30',
    from: { ...BASE.from, time: '11:05' },
    to: { ...BASE.to, time: '15:30' },
    status: 'boarding',
    note: 'Group 2 is boarding now',
  },
]

export const STATUS: Record<FlightStatus, { label: string, tone: string }> = {
  'on-time': {
    label: 'On time',
    tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400',
  },
  'gate-change': {
    label: 'Gate change',
    tone: 'bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400',
  },
  'delayed': {
    label: 'Delayed',
    tone: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400',
  },
  'boarding': {
    label: 'Boarding',
    tone: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-400',
  },
}

/** A barcode drawn from the passenger and flight, so each pass gets its own. */
export function barcodeBars(seed: string): { x: number, w: number }[] {
  let n = 7
  for (const c of seed)
    n = (n * 31 + c.charCodeAt(0)) % 2_147_483_647
  const bars: { x: number, w: number }[] = []
  let x = 0
  while (x < 200) {
    n = (n * 16_807) % 2_147_483_647
    const w = 1 + (n % 3)
    n = (n * 16_807) % 2_147_483_647
    const gap = 1 + (n % 3)
    bars.push({ x, w })
    x += w + gap
  }
  return bars
}
