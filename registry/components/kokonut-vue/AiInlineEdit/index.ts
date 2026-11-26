export { default as AiInlineEdit } from './AiInlineEdit.vue'
export type { AiInlineEditProps } from './AiInlineEdit.vue'

/** A rewrite: the text, a Promise of it, or a stream of text deltas. */
export type InlineEditRewrite = string | Promise<string> | AsyncIterable<string>

/** A word-snapped stretch of one paragraph, in characters. */
export interface InlineEditSpan {
  /** Index of the paragraph. */
  p: number
  start: number
  end: number
}

export interface InlineEditOp {
  kind: 'same' | 'del' | 'add'
  word: string
  /** Whitespace after the word, kept outside the styled span. */
  gap: string
  key: string
}

export type InlineEditPhase
  = | 'idle'
    | 'prompt'
    | 'thinking'
    | 'streaming'
    | 'review'
    | 'settling'
    | 'discarding'
