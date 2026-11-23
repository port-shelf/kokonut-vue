export const FRAMES = 10
// Handles pull to whole seconds within this many px.
export const SNAP_PX = 5

// A longer, labelled tick every five seconds, like a tape ruler.
export const LABEL_EVERY = 5

export const PANORAMA
  = 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=2400&h=800&fit=crop&auto=format&q=80'

export const PARTS = ['start', 'end'] as const

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

export function formatClock(s: number): string {
  const tenths = Math.round(s * 10)
  const whole = Math.floor(tenths / 10)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}.${tenths % 10}`
}
