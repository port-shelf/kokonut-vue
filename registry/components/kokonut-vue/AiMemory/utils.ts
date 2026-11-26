import type { MemoryChange, MemoryItem } from '.'
import { DEMO_REPLIES } from './defaults'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const WORDS = /\S+\s*/g

export type RowState = 'live' | 'new' | 'replaced'

export interface Row extends MemoryItem {
  state: RowState
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  /** The reply failed; text says why. */
  error?: boolean
  /** Id of the memory this reply saved. */
  saved?: string
  savedText?: string
  replaced?: string
}

export function demoRemember(text: string): MemoryChange {
  return DEMO_REPLIES[text] ?? {
    reply: 'Got it. Nothing in that I need to remember.',
  }
}

let counter = 0
export function uid(prefix: string): string {
  counter += 1
  return `${prefix}-${counter}`
}

export function reasonOf(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Something went wrong. Try again.'
}

export function toItem({ state: _, ...item }: Row): MemoryItem {
  return item
}

/**
 * Focuses an element that may not be in the page yet. motion-v's
 * AnimatePresence inserts an entering child a frame after it renders, and
 * focus() does nothing on a detached element, so look again for a few frames.
 */
export function focusWhenAttached(find: () => HTMLElement | null | undefined, tries = 30): void {
  const node = find()
  if (node?.isConnected) {
    node.focus()
  }
  else if (tries > 0) {
    requestAnimationFrame(() => focusWhenAttached(find, tries - 1))
  }
}
