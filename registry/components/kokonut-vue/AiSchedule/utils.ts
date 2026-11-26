export type Status = 'pick' | 'booking' | 'booked'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
/** The day strip runs from 8:00 to 18:00. */
export const DAY_START = 8
export const DAY_HOURS = 10

export function wait(ms: number): Promise<void> {
  return new Promise<void>(r => setTimeout(r, ms))
}

export function reasonOf(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Couldn’t book it. Try again.'
}

export function pct(h: number): string {
  return `${((h - DAY_START) / DAY_HOURS) * 100}%`
}

export function width(a: number, b: number): string {
  return `${((b - a) / DAY_HOURS) * 100}%`
}
