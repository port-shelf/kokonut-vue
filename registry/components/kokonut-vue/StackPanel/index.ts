import type { Component, VNode } from 'vue'

export { default as StackPanel } from './StackPanel.vue'
export type { StackPanelProps } from './StackPanel.vue'
export { default as StackPanelDemo } from './StackPanelDemo.vue'
export type { StackPanelDemoProps } from './StackPanelDemo.vue'

export interface StackRow {
  id: string
  label: string
  /** Grey text on the right, like the current value of a setting. */
  detail?: string
  /** Id of the page this row opens. */
  to?: string
  /** Anything else on the right: a switch, a badge. */
  trailing?: Component | VNode | string
  onSelect?: () => void
  /** Shows a check, for rows that pick one option of a section. */
  selected?: boolean
  /** Shows a switch in this state, for rows that turn something on. */
  checked?: boolean
  tone?: 'default' | 'danger'
}

export interface StackSection {
  title?: string
  rows: StackRow[]
  /** Small print under the section. */
  footer?: string
}

export interface StackPage {
  title: string
  sections: StackSection[]
}
