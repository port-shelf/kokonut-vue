export type SaveState
  = | { kind: 'saved', at: number, fresh: boolean }
    | { kind: 'editing' }
    | { kind: 'saving' }
    | { kind: 'offline', queued: number }
    | { kind: 'syncing', left: number }

export const DEMO_TEXT = 'Launch is Thursday at 10:00. Marketing sends the email first, then we flip the pricing page. Keep the old plans live for a week.'

export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]
export const FRESH_MS = 1600
export const WORD = /\S+/g

export const NEUTRAL = 'bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400'

/** Relative time for the "Saved 20s ago" label. */
export function ago(at: number, now: number): string {
  const s = Math.max(0, Math.round((now - at) / 1000))
  if (s < 10)
    return 'just now'
  if (s < 60)
    return `${Math.floor(s / 5) * 5}s ago`
  return `${Math.floor(s / 60)}m ago`
}
