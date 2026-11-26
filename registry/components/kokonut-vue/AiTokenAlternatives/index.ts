export { default as AiTokenAlternatives } from './AiTokenAlternatives.vue'
export type { AiTokenAlternativesProps } from './AiTokenAlternatives.vue'
export { fromLogprobs } from './utils'

export interface TokenOption {
  text: string
  /** How likely the model was to pick this word, from 0 to 1. */
  p: number
}

export interface TokenSlot {
  id: string
  /** Most likely first. The first one is what the model wrote. */
  options: TokenOption[]
}

/**
 * Plain text, plain text with the model's probability for it, or a word the
 * model nearly wrote differently.
 */
export type AnswerPiece
  = | string
    | { text: string, p: number }
    | { slot: string }

/** An answer, with its own slots when they change from one take to the next. */
export type ComposedAnswer
  = | AnswerPiece[]
    | { pieces: AnswerPiece[], slots: TokenSlot[] }

/** One token of an OpenAI-style `logprobs.content` list. */
export interface LogprobToken {
  token: string
  logprob: number
  top_logprobs?: { token: string, logprob: number }[]
}

export interface Token {
  key: string
  /** Whitespace before the word, kept outside the button. */
  lead: string
  word: string
  p: number
  slot?: string
}

export interface OpenAlternatives {
  slot: string
  x: number
  y: number
}
