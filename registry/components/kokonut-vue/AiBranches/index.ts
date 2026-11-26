export { default as AiBranches } from './AiBranches.vue'
export type { AiBranchesProps } from './AiBranches.vue'

export interface BranchMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  /** Id of the message this one answers or follows. Leave out for the first. */
  parent?: string
}

/** A reply: the text, a Promise of it, or a stream of text deltas. */
export type BranchReply = string | Promise<string> | AsyncIterable<string>

export interface BranchNode {
  id: string
  role: 'root' | 'user' | 'assistant'
  text: string
  parent: string | null
  children: string[]
  /** The reply failed; text says why. */
  error?: boolean
}

export type BranchTree = Record<string, BranchNode>

export type BranchControl = 'prev' | 'next' | 'edit'
