import type { Component } from 'vue'

export { default as AiPrompt } from './AiPrompt.vue'

export interface PromptCommand {
  id: string
  label: string
  description?: string
  /** Icon component, e.g. one from `@lucide/vue`. Defaults to a slash. */
  icon?: Component
}

export interface PromptAttachment {
  id: string
  file: File
}

export interface PromptModel {
  name: string
  /** One line under the name in the menu. */
  description?: string
  /**
   * Effort levels, lowest first, e.g. ["Low", "Medium", "High"]. Leave out
   * for a model without a thinking control: the Effort button hides.
   */
  efforts?: string[]
  /** Effort to start on when the model is picked fresh. */
  defaultEffort?: string
}

export interface PromptSubmitOptions {
  /** The effort level, or null for a model without one. */
  effort: string | null
  files: File[]
  signal: AbortSignal
  command: PromptCommand | null
}
