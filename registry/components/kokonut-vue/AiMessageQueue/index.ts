export { default as AiMessageQueue } from './AiMessageQueue.vue'
export type { AiMessageQueueProps } from './AiMessageQueue.vue'

export interface AgentResponse {
  /** What the agent shows while it works, one line per step. */
  steps: string[]
  reply: string
}

/**
 * One update from a live run: a `step` starts a new line of work (the one
 * before it is done), a `text` adds to the reply.
 */
export type AgentUpdate = { step: string } | { text: string }

export interface QueuedMessage {
  id: string
  text: string
}

export interface UserEntry {
  id: string
  role: 'user'
  text: string
}

export interface AgentEntry {
  id: string
  role: 'agent'
  steps: string[]
  reply: string
  step: number
  status: 'running' | 'done' | 'stopped'
  seconds: number
  /** Follows a stream of updates rather than a timer. */
  live?: boolean
  /** Why the run ended early. */
  error?: string
}

export type Entry = UserEntry | AgentEntry
