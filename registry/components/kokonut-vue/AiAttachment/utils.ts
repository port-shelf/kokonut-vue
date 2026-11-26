import type { AttachedFile, AttachmentStatus } from '.'

export type Phase = AttachmentStatus

export type PageState = 'waiting' | 'reading' | 'read'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
/** Line widths on a page thumbnail, in %, cycled per page. */
export const LINES = [92, 100, 84, 96, 70, 100, 88, 60]
/** Which line of a page a citation points at. */
export const CITED_LINE = 3

export function mb(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)} MB`
}

export function bandLabel(phase: Phase, file: AttachedFile, error?: string): string {
  if (phase === 'done') {
    return `Read ${file.pages} pages`
  }
  if (phase === 'error') {
    return error ?? `Couldn't read ${file.name}`
  }
  return `Reading ${file.name}`
}

export function bandCount(
  phase: Phase,
  read: number,
  pages: number,
  seconds?: number,
): string {
  if (phase === 'done') {
    return seconds === undefined ? '' : `${seconds.toFixed(1)}s`
  }
  if (phase === 'error') {
    return `${read} / ${pages}`
  }
  return `${Math.min(read + 1, pages)} / ${pages}`
}

export function pageState(i: number, read: number, phase: Phase): PageState {
  if (phase === 'done' || i < read) {
    return 'read'
  }
  return i === read && phase === 'reading' ? 'reading' : 'waiting'
}
