import type { AnswerPiece, ComposedAnswer, LogprobToken, Token, TokenSlot } from '.'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const MENU_WIDTH = 252
const TOKEN_PATTERN = /\s+|[^\s,.?!]+|[,.?!]/g
const SPACE = /^\s+$/

/** Words the model was less sure of, so the confidence view has texture. */
const SOFT: Record<string, number> = {
  design: 0.62,
  flows: 0.71,
  build: 0.68,
  bugs: 0.64,
  blockers: 0.6,
  checklist: 0.57,
  together: 0.74,
  everyone: 0.7,
}

/** A steady, high probability for a plain word, so renders match. */
function plainP(word: string, index: number): number {
  if (SOFT[word] !== undefined) {
    return SOFT[word]
  }
  let h = index * 31
  for (const ch of word) {
    h = (h * 33 + ch.charCodeAt(0)) % 997
  }
  return 0.86 + (h % 13) / 100
}

const LEADING_SPACE = /^\s+/
const WORDLIKE = /\p{L}/u

/**
 * Turns a model's logprobs into an answer: each token where another word was
 * at least `minAlternative` likely becomes a slot with those words.
 */
export function fromLogprobs(
  content: LogprobToken[],
  { minAlternative = 0.08, maxOptions = 4 } = {},
): { pieces: AnswerPiece[], slots: TokenSlot[] } {
  const pieces: AnswerPiece[] = []
  const slots: TokenSlot[] = []
  content.forEach((t, i) => {
    const p = Math.exp(t.logprob)
    const lead = t.token.match(LEADING_SPACE)?.[0] ?? ''
    const word = t.token.slice(lead.length)
    const others = (t.top_logprobs ?? [])
      .map(o => ({ text: o.token.trim(), p: Math.exp(o.logprob) }))
      .filter(o => o.text && o.text !== word && o.p >= minAlternative)
    if (!WORDLIKE.test(word) || others.length === 0) {
      pieces.push({ text: t.token, p })
      return
    }
    const id = `t${i}`
    if (lead) {
      pieces.push(lead)
    }
    pieces.push({ slot: id })
    slots.push({
      id,
      options: [{ text: word, p }, ...others].slice(0, maxOptions),
    })
  })
  return { pieces, slots }
}

export function normalize(
  answer: ComposedAnswer,
  fallback: TokenSlot[],
): { pieces: AnswerPiece[], slots: TokenSlot[] } {
  return Array.isArray(answer)
    ? { pieces: answer, slots: fallback }
    : { pieces: answer.pieces, slots: answer.slots }
}

export function reasonOf(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Couldn’t write the rest. Try another word.'
}

/** A piece's text and known probability, or null for a slot. */
function plainText(piece: AnswerPiece): [string, number?] | null {
  if (typeof piece === 'string') {
    return [piece]
  }
  return 'text' in piece ? [piece.text, piece.p] : null
}

export function tokenize(
  pieces: AnswerPiece[],
  choice: Record<string, string>,
  slots: TokenSlot[],
): Token[] {
  const tokens: Token[] = []
  let lead = ''
  const push = (word: string, p: number, slot?: string): void => {
    const index = tokens.length
    tokens.push({ key: `${index}:${word}`, lead, word, p, slot })
    lead = ''
  }
  for (const piece of pieces) {
    const plain = plainText(piece)
    if (plain) {
      const [text, known] = plain
      for (const part of text.match(TOKEN_PATTERN) ?? []) {
        if (SPACE.test(part)) {
          lead += part
        }
        else {
          push(part, known ?? plainP(part, tokens.length))
        }
      }
      continue
    }
    const id = (piece as { slot: string }).slot
    const slot = slots.find(s => s.id === id)
    const picked
      = slot?.options.find(o => o.text === choice[id]) ?? slot?.options[0]
    if (picked) {
      push(picked.text, picked.p, id)
    }
  }
  return tokens
}

export function defaults(slots: TokenSlot[]): Record<string, string> {
  return Object.fromEntries(slots.map(s => [s.id, s.options[0]?.text ?? '']))
}

/** Focuses a button that may still be waiting for AnimatePresence to attach it. */
export function focusWhenAttached(node: HTMLElement, tries = 5): void {
  if (node.isConnected) {
    node.focus({ preventScroll: true })
  }
  else if (tries > 0) {
    requestAnimationFrame(() => focusWhenAttached(node, tries - 1))
  }
}
