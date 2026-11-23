export const MAX = 45
// Ruler spacing: px per degree.
export const PX = 9
// A throw keeps going for this long, in seconds of its release speed.
export const THROW = 0.18
// Releases this close to level land on 0.
export const SNAP = 0.6
export const SETTLE = { type: 'spring', duration: 0.45, bounce: 0.1 } as const
export const TICKS = Array.from({ length: MAX * 2 + 1 }, (_, i) => i - MAX)

export const PHOTO
  = 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=1600&h=1200&fit=crop&auto=format&q=80'

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

// Past the end of the ruler it still moves, with growing resistance.
export function rubber(a: number): number {
  if (Math.abs(a) <= MAX)
    return a
  const over = Math.abs(a) - MAX
  return Math.sign(a) * (MAX + 3 * (1 - Math.exp(-over / 6)))
}

export function formatAngle(a: number): string {
  const v = Math.round(a * 10) / 10
  if (v === 0)
    return '0°'
  return `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}°`
}
