export { default as AiDiffReview } from './AiDiffReview.vue'
export type { AiDiffReviewProps } from './AiDiffReview.vue'

export interface DiffLine {
  type: 'add' | 'remove' | 'context'
  text: string
}

export interface DiffHunk {
  /** First line number of the hunk in the new file. */
  start: number
  lines: DiffLine[]
}

export type FileDecision = 'pending' | 'accepted' | 'rejected'

export interface FileChange {
  path: string
  hunks: DiffHunk[]
  /** True for a file the agent created. */
  created?: boolean
}
