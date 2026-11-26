import type { Component, VNode } from 'vue'

export { default as AiInputSearch } from './AiInputSearch.vue'

export interface SearchTool {
  id: string
  /** Shown in the menu and on the chip. */
  label: string
  /** Icon component, e.g. one from `@lucide/vue`. */
  icon: Component
  /** What the trace says while this tool works, e.g. "Searching the web". */
  activity: string
  /** Placeholder while the tool is picked. */
  placeholder?: string
  /** True when the tool reads sources, so the trace stacks them up. */
  readsSources?: boolean
  /** Runs left today. The menu shows them as dots and locks the tool at zero. */
  limit?: number
  /** One quiet line under the label in the menu. */
  hint?: string
  /** Any CSS color. Tints the icon tile, the pill and the caret. */
  color?: string
}

export interface SearchSource {
  /** e.g. "developer.mozilla.org" */
  domain: string
  title: string
  /** The site's mark, e.g. a favicon or logo (a component or a vnode). Wins over the letter avatar. */
  icon?: Component | VNode
  /** Brand colour for the letter avatar; without it, one is derived. */
  color?: string
}

export interface SearchOptions {
  tool: SearchTool | null
  model: string
  files: File[]
  signal: AbortSignal
  onSource: (source: SearchSource) => void
}
