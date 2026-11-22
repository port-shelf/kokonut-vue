export const EASE_OUT = [0.23, 1, 0.32, 1] as const
export const NOT_DIGIT = /\D/g
export const TEST_CARD = '4242424242424242'

export type Brand = 'visa' | 'mastercard' | 'amex' | 'discover' | 'unknown'

export interface CardDetails {
  brand: Brand
  last4: string
  /** MM/YY */
  expiry: string
}

export interface BrandSpec {
  brand: Brand
  match: RegExp
  groups: number[]
  cvc: number
}

const BRANDS: BrandSpec[] = [
  { brand: 'amex', match: /^3[47]/, groups: [4, 6, 5], cvc: 4 },
  { brand: 'visa', match: /^4/, groups: [4, 4, 4, 4], cvc: 3 },
  {
    brand: 'mastercard',
    match: /^(5[1-5]|2[2-7])/,
    groups: [4, 4, 4, 4],
    cvc: 3,
  },
  {
    brand: 'discover',
    match: /^(6011|65|64[4-9])/,
    groups: [4, 4, 4, 4],
    cvc: 3,
  },
]
const UNKNOWN: BrandSpec = {
  brand: 'unknown',
  match: /^/,
  groups: [4, 4, 4, 4],
  cvc: 3,
}

export const BRAND_NAMES: Record<Brand, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'American Express',
  discover: 'Discover',
  unknown: 'Card',
}

export const PAY_TONES = {
  off: 'bg-zinc-100 text-zinc-400 dark:bg-zinc-900 dark:text-zinc-600',
  ready:
    'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white',
  // Upstream's emerald-600 under white text is 3.77:1, short of AA; emerald-700 is 5.48:1.
  paid: 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950',
}

export function specFor(digits: string): BrandSpec {
  return BRANDS.find(spec => spec.match.test(digits)) ?? UNKNOWN
}

export function lengthOf(spec: BrandSpec): number {
  return spec.groups.reduce((sum, size) => sum + size, 0)
}

/** Cuts digits into the brand's groups: Amex is 4-6-5, the rest 4-4-4-4. */
export function groupsOf(digits: string, spec: BrandSpec): string[] {
  const out: string[] = []
  let at = 0
  for (const size of spec.groups) {
    if (at >= digits.length) {
      break
    }
    out.push(digits.slice(at, at + size))
    at += size
  }
  return out
}

export function luhn(digits: string): boolean {
  let sum = 0
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits.at(-1 - i))
    if (i % 2 === 1) {
      d *= 2
      if (d > 9) {
        d -= 9
      }
    }
    sum += d
  }
  return sum % 10 === 0
}

/** "1" waits for the second digit; "4" means April, so it becomes "04". */
export function formatExpiry(digits: string): string {
  let d = digits
  if (d.length === 1 && Number(d) > 1) {
    d = `0${d}`
  }
  if (d.length <= 2) {
    return d.length === 2 ? `${d} / ` : d
  }
  return `${d.slice(0, 2)} / ${d.slice(2, 4)}`
}

export function expiryProblem(digits: string): string | null {
  if (digits.length < 4) {
    return null
  }
  const month = Number(digits.slice(0, 2))
  const year = 2000 + Number(digits.slice(2, 4))
  if (month < 1 || month > 12) {
    return 'That month doesn\'t exist'
  }
  const now = new Date()
  const thisMonth = now.getFullYear() * 12 + now.getMonth()
  if (year * 12 + month - 1 < thisMonth) {
    return 'This card has expired'
  }
  return null
}

export function rowTone(error: boolean, focused: boolean): string {
  if (error) {
    return 'border-red-400 dark:border-red-500/70'
  }
  return focused
    ? 'border-zinc-500 ring-4 ring-zinc-900/5 dark:border-zinc-500 dark:ring-white/5'
    : 'border-zinc-200 dark:border-zinc-800'
}

/**
 * Runs steps a keystroke apart, with a pause after `pauseAfter` so the
 * number has time to slide away before expiry is typed.
 */
export function playSteps(
  steps: (() => void)[],
  setTimer: (timer: ReturnType<typeof setTimeout>) => void,
  pauseAfter: number,
): void {
  const run = (i: number): void => {
    if (i >= steps.length) {
      return
    }
    steps[i]()
    setTimer(setTimeout(run, i === pauseAfter ? 260 : 45, i + 1))
  }
  run(0)
}

/** What typing into the expiry field leaves, as up to four digits. */
export function nextExpiry(previous: string, raw: string, inputType: string): string {
  let digits = raw.replace(NOT_DIGIT, '').slice(0, 4)
  // Deleting the " / " takes the month digit with it.
  if (
    inputType === 'deleteContentBackward'
    && previous.length === 2
    && digits.length === 2
  ) {
    digits = digits.slice(0, 1)
  }
  if (digits.length === 1 && Number(digits) > 1) {
    digits = `0${digits}`
  }
  return digits
}

/** Backspace in an empty field, or ← at its start, goes to the field before. */
export function stepsBack(event: KeyboardEvent, value: string): boolean {
  const input = event.currentTarget as HTMLInputElement
  const atStart = input.selectionStart === 0 && input.selectionEnd === 0
  return (
    (event.key === 'Backspace' && value.length === 0)
    || (event.key === 'ArrowLeft' && atStart)
  )
}

/** Ghost digits show what's still to type, in the brand's grouping. */
export function ghostsFor(spec: BrandSpec, typedLength: number): string[] {
  let typed = typedLength
  return spec.groups.map((size) => {
    const used = Math.min(size, typed)
    typed -= used
    return '0'.repeat(size - used)
  })
}
