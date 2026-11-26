export { default as AiAttachment } from './AiAttachment.vue'
export type { AiAttachmentProps } from './AiAttachment.vue'

export interface AttachedFile {
  name: string
  /** In bytes. */
  size: number
  pages: number
}

/** A run of text, or a citation to a page (1-based). */
export type AnswerPart = string | { page: number }

/** Where the file is: on its way up, being read, read, or failed. */
export type AttachmentStatus = 'uploading' | 'reading' | 'done' | 'error'
