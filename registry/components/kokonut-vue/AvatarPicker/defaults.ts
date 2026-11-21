import { round2 } from './face'

export const SLOT_COUNT = 5
export const COIN = 128
export const BEZEL = 176
export const TICKS = 60
// One face per half turn. Dragging the coin its own width turns it half a turn.
export const DEG_PER_PX = 180 / COIN
export const MAX_FLICK_STEPS = 10
export const TAP_SLOP = 4
export const DRAG_SPRING = { type: 'spring', stiffness: 140, damping: 22 } as const
export const SHUFFLE_SPRING = { type: 'spring', stiffness: 50, damping: 11 } as const
export const FLY = { type: 'spring', bounce: 0.18, visualDuration: 0.45 } as const
export const MORPH = { type: 'spring', bounce: 0.22, visualDuration: 0.42 } as const
export const MIN_NAME = 2

// Bezel tick marks, rounded so server and client markup match.
export const TICK_LINES = Array.from({ length: TICKS }, (_, i) => {
  const a = (i / TICKS) * Math.PI * 2
  const long = i % 5 === 0
  const r1 = BEZEL / 2 - 3
  const r0 = r1 - (long ? 7 : 4)
  const c = BEZEL / 2
  return {
    key: i,
    long,
    x1: round2(c + Math.sin(a) * r0),
    y1: round2(c - Math.cos(a) * r0),
    x2: round2(c + Math.sin(a) * r1),
    y2: round2(c - Math.cos(a) * r1),
  }
})
