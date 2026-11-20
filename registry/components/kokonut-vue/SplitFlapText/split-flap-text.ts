/** The order the flaps are printed in. A tile can only flip forward. */
export const CHARSET = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:.-/&!?'
/** One flap falling, in ms. Quick, so long trips round the drum still feel brisk. */
export const FLIP = 56
/** Tiles start a beat apart, left to right. */
export const STAGGER = 40

export interface Flip {
  id: number
  from: string
  to: string
}

/** Uppercases a string and swaps every character the drum doesn't have for a blank. */
export function clean(value: string): string {
  return [...value.toUpperCase()].map(c => (CHARSET.includes(c) ? c : ' ')).join('')
}
