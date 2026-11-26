export { default as AiCitations } from './AiCitations.vue'
export type { AiCitationsProps } from './AiCitations.vue'

export interface CitationSource {
  id: string
  title: string
  url: string
  /** Short site name for the chip, such as `MDN`. Defaults to the host. */
  site?: string
  /** The passage that backs the claim, shown in the preview. */
  snippet?: string
}

export interface AnswerPart {
  text: string
  /** Ids of the sources that back this text. A chip follows it. */
  cite?: string[]
}
