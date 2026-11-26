export type Status = 'draft' | 'pending' | 'sending' | 'sent'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const EASE_DRAWER = [0.32, 0.72, 0, 1] as [number, number, number, number]
export const RING = 2 * Math.PI * 8

export function reasonOf(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'It didn’t send. Try again.'
}
