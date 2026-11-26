import type { DiffHunk, DiffLine, FileChange } from '.'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const DEMO_LINE_MS = 90
/** Pause before the demo starts writing, so a replay clears first. */
export const DEMO_START_MS = 320
/** Heights retarget on every streamed line, so they follow a spring. */
export const HEIGHT_SPRING = { type: 'spring', duration: 0.32, bounce: 0 } as const
export const ROW_HEIGHT = 40
export const SWAP_IN = { duration: 0.18, ease: EASE_OUT }
export const SWAP_OUT = { duration: 0.12, ease: EASE_OUT }

/**
 * Focuses a button that was just mounted. motion-v's AnimatePresence inserts
 * an entering child a frame after its ref is set, and focus() does nothing on
 * a detached element, so wait for it to attach.
 */
export function focusWhenAttached(node: HTMLElement, tries = 5): void {
  if (node.isConnected) {
    node.focus()
  }
  else if (tries > 0) {
    requestAnimationFrame(() => focusWhenAttached(node, tries - 1))
  }
}

export function countLines(hunks: DiffHunk[]): { added: number, removed: number } {
  let added = 0
  let removed = 0
  for (const hunk of hunks) {
    for (const line of hunk.lines) {
      if (line.type === 'add') {
        added += 1
      }
      else if (line.type === 'remove') {
        removed += 1
      }
    }
  }
  return { added, removed }
}

/** Cuts the files down to their first `shown` lines, in order. */
export function takeLines(files: FileChange[], shown: number): FileChange[] {
  let left = shown
  const out: FileChange[] = []
  for (const file of files) {
    if (left <= 0) {
      break
    }
    const hunks: DiffHunk[] = []
    for (const hunk of file.hunks) {
      if (left <= 0) {
        break
      }
      hunks.push({ ...hunk, lines: hunk.lines.slice(0, left) })
      left -= hunk.lines.length
    }
    out.push({ ...file, hunks })
  }
  return out
}

export function blockColor(index: number, green: number, total: number): string {
  if (total === 0) {
    return 'bg-zinc-200 dark:bg-zinc-700'
  }
  return index < green ? 'bg-emerald-500' : 'bg-red-500'
}

export const LINE_STYLES: Record<DiffLine['type'], string> = {
  add: 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-200',
  remove: 'bg-red-500/10 text-red-900 dark:text-red-200',
  context: 'text-zinc-600 dark:text-zinc-400',
}
export const LINE_SIGNS: Record<DiffLine['type'], string> = {
  add: '+',
  remove: '−',
  context: ' ',
}
