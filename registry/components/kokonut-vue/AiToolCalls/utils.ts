import type { Component } from 'vue'
import type { ToolCallItem, ToolCallState } from '.'
import { CalendarCheck, FileText, Search, Wrench } from '@lucide/vue'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const FOLD_DELAY = 650
export const DEMO_DURATION = 1000

const SEARCH_TOOL = /search/
const READ_TOOL = /read|fetch|page|file/
const BOOK_TOOL = /calendar|availab|book/
const SEPARATORS = /[_-]+/g

export function iconFor(tool: string): Component {
  if (SEARCH_TOOL.test(tool)) {
    return Search
  }
  if (READ_TOOL.test(tool)) {
    return FileText
  }
  if (BOOK_TOOL.test(tool)) {
    return CalendarCheck
  }
  return Wrench
}

/** A tint per kind of tool, so the folded stack reads at a glance. */
export function tintFor(tool: string): string {
  if (SEARCH_TOOL.test(tool)) {
    return 'bg-sky-50 text-sky-600 ring-sky-600/15 dark:bg-sky-950 dark:text-sky-300 dark:ring-sky-400/20'
  }
  if (READ_TOOL.test(tool)) {
    return 'bg-violet-50 text-violet-600 ring-violet-600/15 dark:bg-violet-950 dark:text-violet-300 dark:ring-violet-400/20'
  }
  if (BOOK_TOOL.test(tool)) {
    return 'bg-orange-50 text-orange-600 ring-orange-600/15 dark:bg-orange-950 dark:text-orange-300 dark:ring-orange-400/20'
  }
  return 'bg-white text-zinc-500 ring-black/[0.08] dark:bg-zinc-900 dark:text-zinc-400 dark:ring-white/10'
}

/** The same tints as text only, for the icons in the open list. */
export function inkFor(tool: string): string {
  if (SEARCH_TOOL.test(tool)) {
    return 'text-sky-600 dark:text-sky-400'
  }
  if (READ_TOOL.test(tool)) {
    return 'text-violet-600 dark:text-violet-400'
  }
  if (BOOK_TOOL.test(tool)) {
    return 'text-orange-600 dark:text-orange-400'
  }
  return 'text-zinc-400 dark:text-zinc-500'
}

export function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`
}

export function ended(state?: ToolCallState): boolean {
  return state === 'output-available'
    || state === 'output-error'
    || state === 'output-denied'
}

export function failed(state?: ToolCallState): boolean {
  return state === 'output-error' || state === 'output-denied'
}

export function runningLabel(call: ToolCallItem): string {
  return call.running ?? call.tool.replace(SEPARATORS, ' ')
}
