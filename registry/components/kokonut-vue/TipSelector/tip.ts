export const EASE_OUT = [0.23, 1, 0.32, 1] as const
/** Width of one percent on the tape, in px. */
export const TICK = 16
export const SETTLE = { type: 'spring', stiffness: 420, damping: 42 } as const

export function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n))
}

export function fmt(n: number, currency: string): string {
  return `${currency}${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** Past either end the tape gives, but less and less. */
export function rubber(value: number, max: number): number {
  if (value < 0) {
    return -Math.sqrt(-value) * 0.9
  }
  return value > max ? max + Math.sqrt(value - max) * 0.9 : value
}
