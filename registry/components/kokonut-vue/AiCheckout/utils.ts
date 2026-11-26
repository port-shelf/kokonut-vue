export type Status = 'review' | 'paying' | 'paid' | 'receipt'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const EASE_DRAWER = [0.32, 0.72, 0, 1] as [number, number, number, number]
export const MORPH = { type: 'spring', stiffness: 420, damping: 36 } as const

export const DEMO_TEXT = {
  prompt: 'Reorder the coffee beans I got last month',
  message: 'Same as October, two bags of Ethiopia Guji. Want me to place it?',
  confirmation: 'Done. I’ll tell you when it ships.',
}

export function demoPay(): Promise<string> {
  return new Promise<string>(resolve => setTimeout(resolve, 1500, '7F2K'))
}

export function reason(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'The payment didn’t go through. Try again.'
}

export function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100)
}
