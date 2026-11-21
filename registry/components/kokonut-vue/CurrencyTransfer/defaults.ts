import type { TransferAccount, TransferStatus } from '.'

export const DEFAULT_FROM: TransferAccount = {
  amount: 500,
  currency: 'USD',
  symbol: '$',
  bank: 'Chase',
  last4: '4589',
}

export const DEFAULT_TO: TransferAccount = {
  amount: 460,
  currency: 'EUR',
  symbol: '€',
  bank: 'Deutsche Bank',
  last4: '7823',
  name: 'Lena Fischer',
}

export const EASE_OUT_CSS = 'cubic-bezier(0.23, 1, 0.32, 1)'
export const EASE_IN_OUT_CSS = 'cubic-bezier(0.77, 0, 0.175, 1)'
// Each step takes this long in the demo, and while processing.
export const STEP_MS = 1100
// Steps done at first render: the payment has already been taken.
export const FIRST_DONE = 1
// While processing, the run waits on the last step (arrival).
export const WAIT_AT = 3
export const DIGIT_STAGGER_MS = 30
// Longer than a UI transition on purpose: it is the one moment the card
// explains (the money changing currency), and it happens once.
export const DIGIT_ROLL_MS = 550
// How long the rail takes to reach the next step; that step's spinner
// waits for it, so progress reads as flowing down the line.
export const RAIL_MS = 350
export const COPIED_MS = 1500

export const STATUSES: TransferStatus[] = ['processing', 'completed', 'failed']

export const PILL: Record<TransferStatus, { label: string, className: string }> = {
  processing: {
    label: 'In progress',
    className: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
  },
  completed: {
    label: 'Arrived',
    className:
      'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300',
  },
  failed: {
    label: 'Failed',
    className:
      'bg-red-500/10 text-red-700 dark:bg-red-400/10 dark:text-red-300',
  },
}
