export interface TypewriterSequence {
  text: string
  deleteAfter?: boolean
  pauseAfter?: number
}

export type TypewriterElement = 'div' | 'p' | 'span' | 'h1' | 'h2' | 'h3'

export const NEXT_SEQUENCE_DELAY = 100
// The caret stays solid while keys are being hit and only starts blinking
// once typing has stopped for this long, as in a text editor.
export const CARET_IDLE_MS = 500
// A wrong key: noticed after this pause, then backspaced and retyped.
export const TYPO_NOTICE_MS = 250
export const DEFAULT_TYPO_RATE = 0.04
// Select-to-delete: the highlight sweeps the phrase in this long, holds
// for a moment, then the text is cut.
export const SELECT_SWEEP_MS = 120
export const SELECT_HOLD_MS = 220

const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

/** The keys around a letter on a QWERTY keyboard, in the same case. */
export function neighbours(char: string | undefined): string {
  if (!char) {
    return ''
  }
  const lower = char.toLowerCase()
  const row = KEY_ROWS.findIndex(keys => keys.includes(lower))
  if (row === -1) {
    return ''
  }
  const keys = KEY_ROWS[row]!
  const col = keys.indexOf(lower)
  const around = [
    keys[col - 1],
    keys[col + 1],
    KEY_ROWS[row - 1]?.[col],
    KEY_ROWS[row + 1]?.[col],
  ]
    .filter(Boolean)
    .join('')
  return char === lower ? around : around.toUpperCase()
}

/** Small seeded generator (Park-Miller), 0 to 1. */
export function createRandom(seed: number): () => number {
  let state = (Math.abs(Math.floor(seed)) % 2_147_483_646) + 1
  return () => {
    state = (state * 16_807) % 2_147_483_647
    return (state - 1) / 2_147_483_646
  }
}

export function getTypingDelay(
  typingSpeed: number,
  naturalVariance: boolean,
  random: () => number,
): number {
  if (!naturalVariance) {
    return typingSpeed
  }
  const roll = random()
  // 10% chance of a hesitation, 10% chance of a burst.
  if (roll < 0.1) {
    return typingSpeed * 2
  }
  if (roll > 0.9) {
    return typingSpeed * 0.5
  }
  // Otherwise +/- 40%.
  return typingSpeed * (0.6 + random() * 0.8)
}

export class Stopped extends Error {}

export interface Position {
  sequence: number
  char: number
  deleting: boolean
}
