import type { Component, VNode } from 'vue'

export { default as AiToolCalls } from './AiToolCalls.vue'
export type { AiToolCallsProps } from './AiToolCalls.vue'

/**
 * The states an AI SDK tool part goes through, so `part.state` can be passed
 * straight in. `output-available`, `output-error` and `output-denied` end
 * a call; the rest show it running.
 */
export type ToolCallState
  = | 'input-streaming'
    | 'input-available'
    | 'approval-requested'
    | 'approval-responded'
    | 'output-available'
    | 'output-error'
    | 'output-denied'

export interface ToolCallItem {
  /** Stable across renders, e.g. the part's `toolCallId`. */
  id: string
  /** The tool's name, such as `web_search`. Picks the icon. */
  tool: string
  /** While it runs, e.g. "Searching the web". Defaults to the tool's name. */
  running?: string
  /** Once done, e.g. "Searched the web". Defaults to `running`. */
  done?: string
  /** The main argument: a query, a URL, a file. */
  detail?: string
  /** A short result, e.g. "8 results". */
  result?: string
  /**
   * Where the call is. Give every call a state to drive the list from your
   * stream; leave them all out and the calls play through on `duration`.
   */
  state?: ToolCallState
  /** Shown in place of the result when the call fails. */
  error?: string
  /** Demo only: how long the call takes, in ms. */
  duration?: number
  /** A component or vnode that replaces the icon picked from the tool's name. */
  icon?: Component | VNode
}
