// Constants and pure helpers for ReceiptPrinter, copied from the upstream component.

export interface ReceiptItem {
  name: string
  quantity: number
  price: number
}

export type Phase = 'idle' | 'printing' | 'hanging' | 'held' | 'falling'

// Where the paper comes out, from the top of the card.
export const SLOT_Y = 64
// The printer feeds a line at a time, with a short stop between lines.
export const LINE = 15
export const FEED_RATE = 34
export const LINE_PAUSE = 0.055
export const LINE_JITTER = 0.05
// Simulation, in px and seconds, on a fixed step.
export const STEP = 1 / 120
export const GRAVITY = 2600
export const DAMPING = 0.996
// While hanging from the slot, a pull stretches only this far, with
// growing resistance, and tears past this much drag.
export const MAX_PULL = 18
export const TEAR_DRAG = 72
// A sharp downward yank tears it too, in px per second.
export const TEAR_SPEED = 900
// A tilted sheet glides sideways as it falls.
export const GLIDE = 0.35
export const REST_EPSILON = 0.02

export const DEFAULT_ITEMS: ReceiptItem[] = [
  { name: 'Flat white', quantity: 2, price: 4.5 },
  { name: 'Almond croissant', quantity: 1, price: 3.8 },
  { name: 'Oat milk', quantity: 2, price: 0.6 },
  { name: 'Banana bread', quantity: 1, price: 3.2 },
]

// Barcode bar widths, fixed so server and browser agree.
export const BARS = [
  2,
  1,
  1,
  3,
  1,
  2,
  2,
  1,
  3,
  1,
  1,
  2,
  1,
  1,
  2,
  3,
  1,
  2,
  1,
  1,
  3,
  2,
  1,
  1,
  2,
  1,
  3,
  1,
  1,
  2,
  2,
  1,
  1,
  3,
  1,
  2,
]

export function damp(distance: number, max: number): number {
  return max * (1 - Math.exp(-distance / max))
}

export function haptic(ms = 8): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator)
    navigator.vibrate(ms)
}

/** Local point p on a sheet turned by `angle`, relative to its corner. */
export function turn(px: number, py: number, angle: number): [number, number] {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return [px * cos - py * sin, px * sin + py * cos]
}

// Serrated edges: the bottom was torn off the last receipt, and the top
// gets the same edge once this one is torn.
const TOOTH = 8
function edge(side: 'top' | 'bottom'): string {
  return `conic-gradient(from ${side === 'bottom' ? '-45deg at 50% 100%' : '135deg at 50% 0'}, #0000, #000 1deg 89deg, #0000 90deg) 50% ${side === 'bottom' ? '100%' : '0'} / ${TOOTH}px ${TOOTH / 2}px repeat-x`
}
const FILL = `linear-gradient(#000 0 0) 0 ${TOOTH / 2}px / 100% calc(100% - ${TOOTH}px) no-repeat`
export const MASK_RESTING = `${edge('bottom')}, linear-gradient(#000 0 0) 0 0 / 100% calc(100% - ${TOOTH / 2}px) no-repeat`
export const MASK_TORN = `${edge('top')}, ${edge('bottom')}, ${FILL}`
