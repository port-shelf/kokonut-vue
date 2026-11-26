import type { AgentStepStatus } from '.'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const LINE_HEIGHT = 24
export const VISIBLE_LINES = 3

export const LABEL_COLORS: Record<AgentStepStatus, string> = {
  pending: 'text-zinc-500 dark:text-zinc-400',
  running: 'text-zinc-900 dark:text-zinc-100',
  done: 'text-zinc-500 dark:text-zinc-400',
  error: 'text-red-600 dark:text-red-400',
}

export function formatDuration(seconds: number): string {
  return seconds < 60
    ? `${seconds}s`
    : `${Math.floor(seconds / 60)}m ${(seconds % 60).toString().padStart(2, '0')}s`
}

export function formatStepTime(ms: number): string {
  return ms < 10_000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms / 1000)}s`
}
