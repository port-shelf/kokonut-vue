import type { Component, VNode } from 'vue'

export { default as AiToolApproval } from './AiToolApproval.vue'
export type { AiToolApprovalProps } from './AiToolApproval.vue'

/**
 * The same states the AI SDK gives a tool part, so a part can be passed
 * straight through: `approval-requested` asks, `approval-responded` runs,
 * and the `output-*` states are the result.
 */
export type ToolCallState
  = | 'approval-requested'
    | 'approval-responded'
    | 'output-available'
    | 'output-denied'
    | 'output-error'

export interface ToolCall {
  id: string
  /** The tool's name, such as `bash` or `write_file`. Picks the icon. */
  tool: string
  /** What the agent wants to do, in plain words: "Run a command". */
  title: string
  /** A command or text shows as code; an object shows as fields. */
  input: string | Record<string, string | number | boolean>
  /** Why the agent wants this, shown under the input. */
  reason?: string
  /** Destructive calls need a press and hold, and are never auto-approved. */
  destructive?: boolean
  state: ToolCallState
  /** Output lines, streamed while running and kept once done. */
  output?: string[]
  /** A component or vnode that replaces the icon picked from the tool's name. */
  icon?: Component | VNode
}
