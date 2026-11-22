import type { IslandTask } from '.'

/** Spring for the island changing shape. */
export const MORPH = { type: 'spring', duration: 0.45, bounce: 0.18 } as const
/** Ease for content swapping in and out. */
export const SWAP: { duration: number, ease: [number, number, number, number] } = { duration: 0.22, ease: [0.23, 1, 0.32, 1] }
export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
/** Tasks that peek out behind the island when it is closed. */
export const MAX_PEEK = 2

/** What a screen reader hears for a task: its label and detail. */
export function describe(task: IslandTask): string {
  return [task.label, task.detail].filter(Boolean).join(', ')
}
