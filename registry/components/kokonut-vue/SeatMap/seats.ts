export const EASE_OUT = [0.23, 1, 0.32, 1] as const

export interface SeatTier {
  name: string
  price: number
  /** Row letters in this tier, front to back. */
  rows: string[]
}

export interface Seat {
  id: string
  row: string
  /** 1-based seat number across the row. */
  number: number
  /** Index of the block (between aisles) the seat is in. */
  block: number
  tier: SeatTier
}

export interface Paint {
  row: string
  from: number
  mode: 'add' | 'remove'
  base: string[]
}

export function seatOrder(a: Seat, b: Seat): number {
  return a.row === b.row ? a.number - b.number : a.row.localeCompare(b.row)
}
