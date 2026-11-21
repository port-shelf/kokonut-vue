export const EASE_OUT = [0.23, 1, 0.32, 1] as const
export const MAX_WHOLE_DIGITS = 7
export const DIGIT = /^\d$/
export const KEY_LABELS: Record<string, string> = {
  'back': 'Delete',
  '.': 'Decimal point',
}
export const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back']

/** One typed character, with an id that follows it as commas move around. */
export interface Char {
  id: number
  char: string
}

export interface Glyph {
  key: string
  char: string
  kind: 'digit' | 'sep' | 'ghost'
}

export function toNumber(chars: Char[]): number {
  return Number.parseFloat(chars.map(c => c.char).join('') || '0')
}

export function money(value: number, currency: string): string {
  return `${currency}${value.toLocaleString('en-US', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}

/** What typing `key` does to the amount: the new characters, or null if it can't take it. */
export function typeKey(
  chars: Char[],
  key: string,
  make: (char: string) => Char,
): Char[] | null {
  const point = chars.findIndex(c => c.char === '.')
  if (key === '.') {
    if (point !== -1) {
      return null
    }
    return chars.length === 0 ? [make('0'), make('.')] : [...chars, make('.')]
  }
  const centsFull = point !== -1 && chars.length - point > 2
  const wholeFull = point === -1 && chars.length >= MAX_WHOLE_DIGITS
  if (centsFull || wholeFull) {
    return null
  }
  // A lone leading zero is replaced, not followed.
  return chars.length === 1 && chars[0]!.char === '0'
    ? [make(key)]
    : [...chars, make(key)]
}

/**
 * Lays typed characters out as an amount: commas every three whole digits,
 * keyed by the digit they sit in front of, and faint zeros after the point
 * for the cents still to come.
 */
export function layout(chars: Char[]): Glyph[] {
  const point = chars.findIndex(c => c.char === '.')
  const whole = point === -1 ? chars : chars.slice(0, point)
  const glyphs: Glyph[] = []

  whole.forEach((c, index) => {
    const fromRight = whole.length - index
    if (index > 0 && fromRight % 3 === 0) {
      glyphs.push({ key: `comma-${c.id}`, char: ',', kind: 'sep' })
    }
    glyphs.push({ key: `d-${c.id}`, char: c.char, kind: 'digit' })
  })

  if (point !== -1) {
    const cents = chars.slice(point + 1)
    glyphs.push({ key: `d-${chars[point]!.id}`, char: '.', kind: 'sep' })
    for (const c of cents) {
      glyphs.push({ key: `d-${c.id}`, char: c.char, kind: 'digit' })
    }
    for (let i = cents.length; i < 2; i++) {
      glyphs.push({ key: `ghost-${i}`, char: '0', kind: 'ghost' })
    }
  }
  return glyphs
}
