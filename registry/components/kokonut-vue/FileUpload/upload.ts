import type { FileError, UploadHelpers } from '.'

export type ItemStatus = 'queued' | 'uploading' | 'done' | 'error' | 'rejected'

export interface QueueItem {
  id: string
  file: File
  index: number
  status: ItemStatus
  progress: number
  attempts: number
  error?: FileError
  previewUrl?: string
}

export const DEFAULT_MAX_FILE_SIZE = 5 * 1024 * 1024
export const CONCURRENCY = 3
const SIMULATED_TICK = 80
export const EASE_OUT = [0.23, 1, 0.32, 1] as const
const FILE_SIZES = ['B', 'KB', 'MB', 'GB', 'TB'] as const

export function formatBytes(bytes: number): string {
  if (!bytes)
    return '0 B'
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    FILE_SIZES.length - 1,
  )
  const value = bytes / 1024 ** i
  return `${value >= 10 || i === 0 ? Math.round(value) : Number(value.toFixed(1))} ${FILE_SIZES[i]}`
}

// Accepts exact MIME types ("image/png"), wildcards ("image/*") and
// extensions (".pdf"), like the input's `accept` attribute.
export function matchesAcceptedType(file: File, acceptedType: string): boolean {
  const accepted = acceptedType.trim().toLowerCase()
  if (!accepted)
    return false
  if (accepted.startsWith('.'))
    return file.name.toLowerCase().endsWith(accepted)
  const fileType = file.type.toLowerCase()
  if (accepted.endsWith('/*'))
    return fileType.startsWith(accepted.slice(0, -1))
  return fileType === accepted
}

// ".pdf" -> "PDF", "image/svg+xml" -> "SVG", "image/*" -> "images".
function describeAcceptedType(acceptedType: string): string {
  const accepted = acceptedType.trim()
  if (accepted.startsWith('.'))
    return accepted.slice(1).toUpperCase()
  const [kind = '', subtype = ''] = accepted.split('/')
  if (subtype === '*')
    return `${kind.toLowerCase()}s`
  return subtype.split('+')[0].toUpperCase()
}

export function describeAcceptedTypes(acceptedTypes: string[]): string {
  const labels = acceptedTypes.map(describeAcceptedType).filter(Boolean)
  if (!labels.length)
    return 'Any file'
  const text
    = labels.length > 1
      ? `${labels.slice(0, -1).join(', ')} or ${labels.at(-1)}`
      : labels[0]
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  if (dot <= 0 || dot === name.length - 1)
    return 'FILE'
  return name
    .slice(dot + 1)
    .slice(0, 4)
    .toUpperCase()
}

export function clampProgress(value: number): number {
  return Math.min(Math.max(value, 0), 100)
}

export function isFileDrag(e: { dataTransfer: DataTransfer | null }): boolean {
  return Boolean(e.dataTransfer?.types.includes('Files'))
}

export function countDraggedFiles(dataTransfer: DataTransfer): number {
  let count = 0
  for (const item of Array.from(dataTransfer.items)) {
    if (item.kind === 'file')
      count += 1
  }
  return count
}

// Default upload: advances in uneven steps, like a real network would.
export function simulateUpload(
  { onProgress, signal }: UploadHelpers,
  duration: number,
  shouldFail: boolean,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (duration <= 0) {
      resolve()
      return
    }
    let progress = 0
    const interval = setInterval(() => {
      progress = Math.min(
        progress
        + (100 * SIMULATED_TICK * (0.4 + Math.random() * 1.2)) / duration,
        100,
      )
      if (shouldFail && progress >= 58) {
        clearInterval(interval)
        reject(new Error('Connection lost'))
        return
      }
      onProgress(progress)
      if (progress >= 100) {
        clearInterval(interval)
        resolve()
      }
    }, SIMULATED_TICK)
    signal.addEventListener(
      'abort',
      () => {
        clearInterval(interval)
        reject(new DOMException('Upload cancelled', 'AbortError'))
      },
      { once: true },
    )
  })
}

export function buildItems(
  files: File[],
  { room, validate, nextId }: {
    room: number
    validate: (file: File) => FileError | null
    nextId: () => { id: string, index: number }
  },
): { added: QueueItem[], skipped: number } {
  const added: QueueItem[] = []
  let accepted = 0
  let skipped = 0
  for (const file of files) {
    const error = validate(file) ?? undefined
    if (!error && accepted >= room) {
      skipped += 1
      continue
    }
    if (!error)
      accepted += 1
    const { id, index } = nextId()
    added.push({
      id,
      file,
      index,
      status: error ? 'rejected' : 'queued',
      progress: 0,
      attempts: 0,
      error,
      previewUrl:
        !error && file.type.startsWith('image/')
          ? URL.createObjectURL(file)
          : undefined,
    })
  }
  return { added, skipped }
}

export function summarize(items: QueueItem[]): { done: number, failed: number, busy: boolean } {
  let done = 0
  let failed = 0
  let busy = false
  for (const item of items) {
    if (item.status === 'done')
      done += 1
    else if (item.status === 'error' || item.status === 'rejected')
      failed += 1
    else
      busy = true
  }
  return { done, failed, busy }
}

export function zoneCopy({ isFull, overZone, windowDrag, multiple, limit, maxFileSize, acceptedFileTypes }: {
  isFull: boolean
  overZone: number
  windowDrag: boolean
  multiple: boolean
  limit: number
  maxFileSize: number
  acceptedFileTypes: string[]
}): { title: string, showBrowse: boolean, hint: string } {
  const noun = multiple ? 'files' : 'a file'
  if (isFull) {
    return {
      title: 'File limit reached',
      showBrowse: false,
      hint: 'Remove a file to add another',
    }
  }
  const sizeHint
    = maxFileSize > 0 && Number.isFinite(maxFileSize)
      ? ` up to ${formatBytes(maxFileSize)}`
      : ''
  const hint = `${describeAcceptedTypes(acceptedFileTypes)}${sizeHint}${multiple ? ` · ${limit} max` : ''}`
  if (overZone) {
    return {
      title: `Release to add ${overZone} ${overZone === 1 ? 'file' : 'files'}`,
      showBrowse: false,
      hint,
    }
  }
  if (windowDrag)
    return { title: `Drop ${noun} here`, showBrowse: false, hint }
  return { title: `Drop ${noun} here or `, showBrowse: true, hint }
}

export function statusLine(item: QueueItem): string {
  switch (item.status) {
    case 'queued':
      return 'Waiting'
    case 'uploading':
      return `${Math.round(item.progress)}%`
    case 'done':
      return 'Uploaded'
    case 'error':
    case 'rejected':
      return item.error?.message ?? 'Upload failed'
    default:
      return ''
  }
}

// text-zinc-500 (upstream: text-zinc-400, dark:text-zinc-500) so the Retry label and the X icon reach 4.5:1.
export const ICON_BUTTON
  = 'flex size-7 shrink-0 items-center justify-center rounded-md text-zinc-500 outline-none transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900/20 active:bg-zinc-200 dark:text-zinc-400 dark:active:bg-zinc-700 dark:focus-visible:ring-white/25 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
