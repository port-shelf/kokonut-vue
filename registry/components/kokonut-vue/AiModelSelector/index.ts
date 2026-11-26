import type { Component, VNode } from 'vue'

export { default as AiModelSelector } from './AiModelSelector.vue'
export type { AiModelSelectorProps } from './AiModelSelector.vue'

export interface EffortLevel {
  id: string
  label: string
  /** One line on the trade-off, shown under the track. */
  hint?: string
}

export interface ModelOption {
  id: string
  name: string
  description?: string
  /** A mark shown before the name. Claude models get the Claude mark. */
  icon?: Component | VNode | string
  /** Effort levels the model supports, lowest first. */
  efforts: EffortLevel[]
  /** Effort to land on when the model is picked fresh. */
  defaultEffort?: string
}

export interface ModelSelection {
  model: string
  effort: string
}
