export { default as AiMemory } from './AiMemory.vue'
export type { AiMemoryProps } from './AiMemory.vue'

export interface MemoryItem {
  id: string
  text: string
  group: string
  /** When it was saved, in words, e.g. "Today" or "Sep 12". */
  saved: string
}

export interface MemoryChange {
  reply: string
  /** A fact to save. With `replaces`, it takes the place of an older one. */
  memory?: { text: string, group: string, replaces?: string }
}
