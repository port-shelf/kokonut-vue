export { default as AiRedact } from './AiRedact.vue'
export type { AiRedactProps } from './AiRedact.vue'

export type RedactKind = 'email' | 'phone' | 'card' | 'secret' | 'name'

/** A reply: the text, a Promise of it, or a stream of text deltas. */
export type Reply = string | Promise<string> | AsyncIterable<string>

export interface RedactMatch {
  start: number
  end: number
  kind: RedactKind
  value: string
  token: string
}

export type RedactSegment = string | { token: string, value: string, kind: RedactKind }

export interface RedactMessage {
  id: string
  role: 'user' | 'assistant'
  segments: RedactSegment[]
  /** The reply failed; segments hold why. */
  error?: boolean
}
