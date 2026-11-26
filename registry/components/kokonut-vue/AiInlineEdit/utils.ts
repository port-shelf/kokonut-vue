import type { InlineEditOp, InlineEditPhase, InlineEditRewrite, InlineEditSpan } from '.'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const BAR_WIDTH = 384
export const PAD = 16
export const APPLE = /Mac|iPhone|iPad/

const WORD = /\S+\s*/g
const TRAILING = /\s+$/
const SPACE = /\s/

export interface Indexed {
  op: InlineEditOp
  index: number
}

function split(text: string): { word: string, gap: string }[] {
  return (text.match(WORD) ?? []).map((w) => {
    const gap = w.match(TRAILING)?.[0] ?? ''
    return { word: w.slice(0, w.length - gap.length), gap }
  })
}

/** Word-level diff, deletions before insertions in each changed run. */
export function diff(from: string, to: string): InlineEditOp[] {
  const a = split(from)
  const b = split(to)
  const lcs: number[][] = Array.from({ length: a.length + 1 }, () =>
    Array.from<number>({ length: b.length + 1 }).fill(0))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j]
        = a[i].word === b[j].word
          ? lcs[i + 1][j + 1] + 1
          : Math.max(lcs[i + 1][j], lcs[i][j + 1])
    }
  }
  const ops: InlineEditOp[] = []
  let dels: InlineEditOp[] = []
  let adds: InlineEditOp[] = []
  const flush = (): void => {
    ops.push(...dels, ...adds)
    dels = []
    adds = []
  }
  const make = (kind: InlineEditOp['kind'], w: { word: string, gap: string }): InlineEditOp => ({
    kind,
    word: w.word,
    gap: w.gap || ' ',
    key: `${kind}${ops.length + dels.length + adds.length}:${w.word}`,
  })
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i].word === b[j].word) {
      flush()
      ops.push(make('same', b[j]))
      i++
      j++
    }
    else if (
      j >= b.length
      || (i < a.length && lcs[i + 1][j] >= lcs[i][j + 1])
    ) {
      dels.push(make('del', a[i]))
      i++
    }
    else {
      adds.push(make('add', b[j]))
      j++
    }
  }
  flush()
  // The selection ends on a word, so the last op should not add a space.
  const last = ops.at(-1)
  if (last) {
    last.gap = ''
  }
  return ops
}

/** Groups neighbouring removed or added words; kept words stand alone. */
export function runs(ops: InlineEditOp[]): Indexed[][] {
  const out: Indexed[][] = []
  for (const [index, op] of ops.entries()) {
    const last = out.at(-1)
    if (last && op.kind !== 'same' && last[0].op.kind === op.kind) {
      last.push({ op, index })
    }
    else {
      out.push([{ op, index }])
    }
  }
  return out
}

export function join(run: Indexed[]): string {
  return run.map((r, k) => r.op.word + (k < run.length - 1 ? r.op.gap : '')).join('')
}

/** Character offset of a DOM position inside a paragraph. */
function offsetIn(para: HTMLElement, node: Node, at: number): number {
  const pre = document.createRange()
  pre.selectNodeContents(para)
  pre.setEnd(node, at)
  return pre.toString().length
}

/** Grows a range to whole words and trims the spaces at its ends. */
function snap(text: string, start: number, end: number): { from: number, to: number } {
  let from = start
  let to = end
  while (from > 0 && !SPACE.test(text[from - 1])) {
    from--
  }
  while (to < text.length && !SPACE.test(text[to])) {
    to++
  }
  while (from < to && SPACE.test(text[from])) {
    from++
  }
  while (to > from && SPACE.test(text[to - 1])) {
    to--
  }
  return { from, to }
}

/** The page selection as a word-snapped span of one paragraph, if any. */
export function readSelection(
  selection: Selection | null,
  root: HTMLElement,
  doc: string[],
): InlineEditSpan | null {
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
    return null
  }
  const range = selection.getRangeAt(0)
  const start = range.startContainer
  const el = start.nodeType === 1 ? (start as Element) : start.parentElement
  const para = el?.closest<HTMLElement>('[data-para]')
  if (!(para && root.contains(para))) {
    return null
  }
  const p = Number(para.dataset.para)
  const text = doc[p]
  const end = para.contains(range.endContainer)
    ? offsetIn(para, range.endContainer, range.endOffset)
    : text.length
  const { from, to } = snap(
    text,
    offsetIn(para, start, range.startOffset),
    end,
  )
  return to - from < 2 ? null : { p, start: from, end: to }
}

export function stepDelay(op: InlineEditOp): number {
  if (op.kind === 'add') {
    return 34 + Math.min(42, op.word.length * 6)
  }
  return op.kind === 'del' ? 26 : 16
}

function isStream(value: InlineEditRewrite): value is AsyncIterable<string> {
  return typeof value === 'object' && Symbol.asyncIterator in value
}

/** The whole text of a rewrite, gathering a stream's deltas. */
export async function collect(result: InlineEditRewrite): Promise<string> {
  if (!isStream(result)) {
    return await result
  }
  let text = ''
  for await (const delta of result) {
    text += delta
  }
  return text
}

export function reasonOf(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Couldn’t rewrite that. Try again.'
}

/** Phases that look the same share one bar, so it doesn't crossfade. */
export function barPhase(phase: InlineEditPhase): InlineEditPhase {
  if (phase === 'settling' || phase === 'discarding') {
    return 'review'
  }
  return phase === 'thinking' ? 'streaming' : phase
}

/**
 * Focuses a button that was just mounted. motion-v's AnimatePresence inserts
 * an entering child a frame after its ref is set, and focus() does nothing on
 * a detached element, so wait for it to attach.
 */
export function focusWhenAttached(node: HTMLElement, tries = 5): void {
  if (node.isConnected) {
    node.focus({ preventScroll: true })
  }
  else if (tries > 0) {
    requestAnimationFrame(() => focusWhenAttached(node, tries - 1))
  }
}
