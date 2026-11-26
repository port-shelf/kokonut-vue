import type { BranchMessage, BranchReply, BranchTree } from '.'

export const ROOT = 'root'
export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const ROW = 30
export const LANE = 18
export const PAD = 12
export const WORD_GAP = /(\s+)/

const TRAILING_STOP = /[.!?]+$/

export function demoReply(prompt: string): string {
  const quoted = prompt.replace(TRAILING_STOP, '')
  const short = quoted.length > 48 ? `${quoted.slice(0, 48)}…` : quoted
  return `Here is a version built around “${short}”. I kept it to three days and put the busiest stops in the mornings, so the afternoons stay free for wandering.`
}

function isStream(value: BranchReply): value is AsyncIterable<string> {
  return typeof value === 'object' && Symbol.asyncIterator in value
}

/** Reads a reply, calling `onText` with all the text so far. */
export async function readReply(reply: BranchReply, onText: (text: string) => void): Promise<void> {
  if (!isStream(reply)) {
    onText(await reply)
    return
  }
  let text = ''
  for await (const delta of reply) {
    text += delta
    onText(text)
  }
}

export function reasonOf(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Couldn’t write a reply. Try again.'
}

/** The tree back as a flat list, the shape `messages` takes. */
export function flatten(tree: BranchTree): BranchMessage[] {
  return Object.values(tree)
    .filter(n => n.role !== 'root' && !n.error)
    .map(n => ({
      id: n.id,
      role: n.role as BranchMessage['role'],
      text: n.text,
      parent: n.parent === ROOT ? undefined : (n.parent ?? undefined),
    }))
}

/** The messages from the top of the tree down to `id`, not including it. */
export function historyOf(tree: BranchTree, id: string): BranchMessage[] {
  const out: BranchMessage[] = []
  let at = tree[id].parent
  while (at && at !== ROOT) {
    const n = tree[at]
    out.unshift({
      id: n.id,
      role: n.role as BranchMessage['role'],
      text: n.text,
      parent: n.parent === ROOT ? undefined : (n.parent ?? undefined),
    })
    at = n.parent
  }
  return out
}

export function buildTree(messages: BranchMessage[]): BranchTree {
  const tree: BranchTree = {
    [ROOT]: { id: ROOT, role: 'root', text: '', parent: null, children: [] },
  }
  for (const m of messages) {
    tree[m.id] = {
      id: m.id,
      role: m.role,
      text: m.text,
      parent: m.parent ?? ROOT,
      children: [],
    }
  }
  for (const m of messages) {
    tree[m.parent ?? ROOT]?.children.push(m.id)
  }
  return tree
}

/** Follow the picked child at every fork, from the top to a leaf. */
export function pathOf(tree: BranchTree, picked: Record<string, number>): string[] {
  const path: string[] = []
  let node = tree[ROOT]
  while (node.children.length > 0) {
    const next
      = node.children[Math.min(picked[node.id] ?? 0, node.children.length - 1)]
    path.push(next)
    node = tree[next]
  }
  return path
}

export interface BranchLayout {
  pos: Record<string, { row: number, lane: number }>
  lanes: number
  rows: number
}

/** Rows by depth; the first child keeps its parent's lane, others branch right. */
export function layout(tree: BranchTree): BranchLayout {
  const pos: BranchLayout['pos'] = {}
  let lanes = 1
  let rows = 1
  const visit = (id: string, row: number, lane: number): void => {
    pos[id] = { row, lane }
    rows = Math.max(rows, row + 1)
    tree[id].children.forEach((child, i) => {
      if (i === 0) {
        visit(child, row + 1, lane)
      }
      else {
        visit(child, row + 1, lanes)
        lanes += 1
      }
    })
  }
  visit(ROOT, 0, 0)
  return { pos, lanes, rows }
}

/** How much of a reply to show: a demo reply types in, a live one shows all. */
export function wordsFor(
  id: string,
  writing: { id: string, words: number } | null,
  answering: string | null,
): number | undefined {
  if (writing?.id === id) {
    return writing.words
  }
  return answering === id ? Number.POSITIVE_INFINITY : undefined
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
