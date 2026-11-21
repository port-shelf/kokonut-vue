export { default as FileUpload } from './FileUpload.vue'
export type { FileUploadProps } from './FileUpload.vue'

export interface FileError {
  message: string
  code: string
}

export interface UploadHelpers {
  /** Report upload progress from 0 to 100. */
  onProgress: (percent: number) => void
  /** Aborted when the row is removed or the component unmounts. */
  signal: AbortSignal
}
