import type { Component, VNode } from 'vue'

export { default as AiConnect } from './AiConnect.vue'
export type { AiConnectProps } from './AiConnect.vue'

export interface ConnectScope {
  label: string
  /** A limit rather than a permission, shown struck through in grey. */
  denied?: boolean
  /** A component or vnode drawn at 14px before the label. Defaults to a check. */
  icon?: Component | VNode
}

/**
 * Where the tool call is, from your app. `needs-access` shows the card;
 * `running` is the call before access was asked for, or after it was given.
 */
export type ConnectStatus = 'needs-access' | 'running' | 'done' | 'error'
