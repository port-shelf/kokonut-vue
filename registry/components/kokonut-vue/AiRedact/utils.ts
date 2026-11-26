import type { Component } from 'vue'
import type { RedactKind, RedactMatch, RedactSegment, Reply } from '.'
import { CreditCard, KeyRound, Mail, Phone, User } from '@lucide/vue'

export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]

const PATTERNS: { kind: RedactKind, pattern: RegExp }[] = [
  {
    kind: 'secret',
    pattern:
      /\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{8,}|\bghp_[A-Za-z0-9]{20,}/g,
  },
  { kind: 'card', pattern: /\b\d{4}(?:[ -]?\d{4}){3}\b/g },
  { kind: 'email', pattern: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g },
  { kind: 'phone', pattern: /\+\d[\d ().-]{7,}\d/g },
]
const TOKEN = /\b(EMAIL|PHONE|CARD|SECRET|PERSON)_\d+\b/g
const ESCAPE = /[.*+?^${}()|[\]\\]/g
const WORDS = /\S+\s*|\s+/g

const LABEL: Record<RedactKind, string> = {
  email: 'EMAIL',
  phone: 'PHONE',
  card: 'CARD',
  secret: 'SECRET',
  name: 'PERSON',
}

export const ICON: Record<RedactKind, Component> = {
  email: Mail,
  phone: Phone,
  card: CreditCard,
  secret: KeyRound,
  name: User,
}

/**
 * What "send as is" remembers. Tokens are numbered by position, so keying on
 * the token would unmask a different value once the text above it changes.
 */
export function keepKey(m: { kind: RedactKind, value: string }): string {
  return `${m.kind}:${m.value}`
}

/** Finds everything worth masking, numbering repeats with the same token. */
export function detect(text: string, names: string[]): RedactMatch[] {
  const found: Omit<RedactMatch, 'token'>[] = []
  const taken = (start: number, end: number): boolean =>
    found.some(m => start < m.end && end > m.start)
  const patterns = [
    ...PATTERNS,
    ...names.map(name => ({
      kind: 'name' as const,
      pattern: new RegExp(`\\b${name.replace(ESCAPE, '\\$&')}\\b`, 'g'),
    })),
  ]
  for (const { kind, pattern } of patterns) {
    for (const m of text.matchAll(pattern)) {
      const start = m.index ?? 0
      const end = start + m[0].length
      if (!taken(start, end)) {
        found.push({ start, end, kind, value: m[0] })
      }
    }
  }
  found.sort((a, b) => a.start - b.start)
  const tokens = new Map<string, string>()
  const counts: Partial<Record<RedactKind, number>> = {}
  return found.map((m) => {
    const key = `${m.kind}:${m.value}`
    let token = tokens.get(key)
    if (!token) {
      counts[m.kind] = (counts[m.kind] ?? 0) + 1
      token = `${LABEL[m.kind]}_${counts[m.kind]}`
      tokens.set(key, token)
    }
    return { ...m, token }
  })
}

export function toSegments(text: string, matches: RedactMatch[], kept: Set<string>): RedactSegment[] {
  const out: RedactSegment[] = []
  let at = 0
  for (const m of matches) {
    if (kept.has(keepKey(m))) {
      continue
    }
    if (m.start > at) {
      out.push(text.slice(at, m.start))
    }
    out.push({ token: m.token, value: m.value, kind: m.kind })
    at = m.end
  }
  out.push(text.slice(at))
  return out.filter(s => s !== '')
}

export function flatten(segments: RedactSegment[]): string {
  return segments.map(s => (typeof s === 'string' ? s : s.token)).join('')
}

/** Turns placeholders in the reply back into segments with real values. */
export function restore(reply: string, matches: RedactMatch[]): RedactSegment[] {
  const byToken = new Map(matches.map(m => [m.token, m]))
  const out: RedactSegment[] = []
  let at = 0
  for (const m of reply.matchAll(TOKEN)) {
    const hit = byToken.get(m[0])
    const start = m.index ?? 0
    if (!hit) {
      continue
    }
    out.push(reply.slice(at, start))
    out.push({ token: hit.token, value: hit.value, kind: hit.kind })
    at = start + m[0].length
  }
  out.push(reply.slice(at))
  return out.filter(s => s !== '')
}

/** Splits text segments into words so a reply can stream in. */
export function pieces(segments: RedactSegment[]): RedactSegment[] {
  return segments.flatMap((s): RedactSegment[] =>
    typeof s === 'string' ? [...(s.match(WORDS) ?? [])] : [s],
  )
}

function isStream(value: Reply): value is AsyncIterable<string> {
  return typeof value === 'object' && Symbol.asyncIterator in value
}

/** Reads a reply, calling `onText` with all the text so far. */
export async function readReply(reply: Reply, onText: (text: string) => void): Promise<void> {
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
    : 'Something went wrong. Try again.'
}

let counter = 0
export function uid(): string {
  counter += 1
  return `m${counter}`
}
