import type { Component, VNode } from 'vue'

export interface CommandItem {
  id: string
  label: string
  /** An icon: a vnode, a component or a string, drawn as given. */
  icon?: Component | VNode | string | null
  /** Section heading on its page, such as "Actions" or "Links". */
  group?: string
  /** Extra words the row matches on, without being shown. */
  keywords?: string[]
  /** Keys shown at the end of the row, such as ["⌘", "N"]. */
  shortcut?: string[]
  /** Marks the row as a link. `onSelect` decides how to open it. */
  href?: string
  /** Choosing the row opens these as a nested page instead of running it. */
  children?: CommandItem[]
  /** Input placeholder while this item's page is open. */
  placeholder?: string
}

/** @deprecated Use `CommandItem`. */
export type Action = CommandItem

export interface Entry {
  item: CommandItem
  /** Ancestors below the current page, shown as a "Parent ›" prefix. */
  path: CommandItem[]
}

export interface Row extends Entry {
  key: string
  matches: number[]
  score: number
}

export interface Section {
  key: string
  label?: string
  rows: Row[]
}

export type InputSource = 'keyboard' | 'pointer'
export type RunStatus = 'pending' | 'done'

export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
export const HOLD_MS = 400
export const RECENT_LIMIT = 3

/* ---------------------------------------------------------------- matching */

const WORD_BREAK = /[\s\-_/.]/
const WHITESPACE = /\s+/g
export const APPLE_PLATFORM = /mac|iphone|ipad/i

function isWordStart(text: string, i: number): boolean {
  return i === 0 || WORD_BREAK.test(text[i - 1] ?? '')
}

/** The first word start at or after `from` that holds `ch`, else `from`. */
function nextWordStart(t: string, ch: string, from: number): number {
  for (let j = from; j < t.length; j++) {
    if (t[j] === ch && isWordStart(t, j)) {
      return j
    }
  }
  return from
}

function subsequence(t: string, q: string, preferWordStarts: boolean): { score: number, matches: number[] } | null {
  const matches: number[] = []
  let score = 0
  let from = 0
  for (const ch of q) {
    let i = t.indexOf(ch, from)
    if (i < 0) {
      return null
    }
    const prev = matches.at(-1)
    // Unless it continues a run, jump ahead to a word start holding `ch`.
    if (preferWordStarts && (prev === undefined || i !== prev + 1)) {
      i = nextWordStart(t, ch, i)
    }
    score += prev !== undefined && i === prev + 1 ? 6 : 1
    score += isWordStart(t, i) ? 8 : 0
    score -= prev === undefined ? i * 0.5 : (i - prev - 1) * 0.2
    matches.push(i)
    from = i + 1
  }
  return { score, matches }
}

/**
 * Fuzzy match. Returns the matched character indices and a score that favours
 * contiguous runs, word starts and early matches; null when `query` is not a
 * subsequence of `text`.
 */
export function fuzzyMatch(
  text: string,
  query: string,
): { score: number, matches: number[] } | null {
  const t = text.toLowerCase()
  const q = query.toLowerCase().replace(WHITESPACE, '')
  if (!q) {
    return { score: 0, matches: [] }
  }
  const at = t.indexOf(q)
  if (at >= 0) {
    const matches = Array.from({ length: q.length }, (_, k) => at + k)
    return { score: 100 - at + (isWordStart(t, at) ? 30 : 0), matches }
  }
  return subsequence(t, q, true) ?? subsequence(t, q, false)
}

function scoreEntry(entry: Entry, query: string): { score: number, matches: number[] } | null {
  const onLabel = fuzzyMatch(entry.item.label, query)
  if (onLabel) {
    return onLabel
  }
  // Parent labels and keywords still find the row, ranked lower, unbolded.
  const extra = [
    ...entry.path.map(p => p.label),
    ...(entry.item.keywords ?? []),
  ]
  let best: number | null = null
  for (const word of extra) {
    const hit = fuzzyMatch(word, query)
    if (hit && (best === null || hit.score > best)) {
      best = hit.score
    }
  }
  return best === null ? null : { score: best / 2, matches: [] }
}

/* ---------------------------------------------------------------- sections */

function flatten(items: CommandItem[], path: CommandItem[] = []): Entry[] {
  const out: Entry[] = []
  for (const item of items) {
    out.push({ item, path })
    if (item.children) {
      out.push(...flatten(item.children, [...path, item]))
    }
  }
  return out
}

function groupRows(rows: Row[], fallback?: string): Section[] {
  const byGroup = new Map<string, Row[]>()
  for (const row of rows) {
    const label = row.path[0]?.group ?? row.item.group ?? fallback ?? ''
    const list = byGroup.get(label) ?? []
    list.push(row)
    byGroup.set(label, list)
  }
  return [...byGroup].map(([label, list]) => ({
    key: label || 'items',
    label: label || undefined,
    rows: list,
  }))
}

export function buildSections(
  page: CommandItem | undefined,
  rootItems: CommandItem[],
  query: string,
  recent: Entry[],
): Section[] {
  const items = page?.children ?? rootItems
  const fallback = page?.label

  if (!query.trim()) {
    const rows = items.map<Row>(item => ({
      item,
      path: [],
      key: item.id,
      matches: [],
      score: 0,
    }))
    const sections = groupRows(rows, fallback)
    if (!page && recent.length > 0) {
      sections.unshift({
        key: 'recent',
        label: 'Recent',
        rows: recent.map(e => ({
          ...e,
          key: `recent-${e.item.id}`,
          matches: [],
          score: 0,
        })),
      })
    }
    return sections
  }

  // Searching from a page also reaches the rows nested inside it.
  const rows: Row[] = []
  for (const entry of flatten(items)) {
    const hit = scoreEntry(entry, query)
    if (hit) {
      rows.push({ ...entry, key: entry.item.id, ...hit })
    }
  }
  const sections = groupRows(rows, fallback)
  for (const section of sections) {
    section.rows.sort((a, b) => b.score - a.score)
  }
  return sections
}

export function findEntry(items: CommandItem[], id: string): Entry | undefined {
  return flatten(items).find(e => e.item.id === id)
}

/* ---------------------------------------------------------------- keys */

export function isPaletteCombo(e: KeyboardEvent): boolean {
  return (
    (e.metaKey || e.ctrlKey)
    && !e.altKey
    && !e.shiftKey
    && e.key.toLowerCase() === 'k'
  )
}

/** Focus sits in an open modal dialog that does not hold the palette. */
export function inOtherModal(focused: Element | null, root: HTMLElement): boolean {
  const modal = focused?.closest('[aria-modal="true"]')
  return Boolean(modal && !modal.contains(root))
}
