export const SPEEDS = [1, 1.5, 2]
export const WHITESPACE = /\s+/

export interface TranscriptSegment {
  speaker: string
  /** Seconds from the start. */
  start: number
  end: number
  text: string
}

export interface Word {
  text: string
  start: number
  /** Index across the whole transcript. */
  index: number
}

// Times each segment from its word count, with a breath between speakers.
function timed(lines: [string, string][]): TranscriptSegment[] {
  const out: TranscriptSegment[] = []
  let t = 0.6
  for (const [speaker, text] of lines) {
    const words = text.split(WHITESPACE).length
    const end = t + words / 2.7
    out.push({ speaker, start: t, end, text })
    t = end + 0.7
  }
  return out
}

export const DEFAULT_SEGMENTS = timed([
  [
    'Maya',
    'Welcome back. Today we\'re talking about the small details in interfaces, the ones nobody notices until they\'re missing.',
  ],
  [
    'Theo',
    'Right. Like a menu that opens in a hundred and fifty milliseconds instead of four hundred. You never think about it, but the slow one feels broken.',
  ],
  ['Maya', 'So where do you start when something feels off?'],
  [
    'Theo',
    'I slow it down. I record the screen and step through it frame by frame. Most of the time the easing is wrong, or two things move that should move as one.',
  ],
  ['Maya', 'And when it finally feels right?'],
  [
    'Theo',
    'Then I stop touching it. The best motion is the kind you only miss when it\'s gone.',
  ],
])

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// Spreads a segment's time over its words by length, so long words last longer.
export function splitWords(segments: TranscriptSegment[]): Word[][] {
  let index = 0
  return segments.map((segment) => {
    const parts = segment.text.split(WHITESPACE).filter(Boolean)
    const total = parts.reduce((sum, w) => sum + w.length + 1, 0)
    let t = segment.start
    return parts.map((text) => {
      const word = { text, start: t, index }
      t += ((text.length + 1) / total) * (segment.end - segment.start)
      index += 1
      return word
    })
  })
}

// What each paragraph needs to know: all spoken, none yet, or which word.
// Past and future paragraphs get a constant, so they skip re-rendering.
export function paragraphActive(segment: number, current: number, active: number): number {
  if (segment < current)
    return Number.MAX_SAFE_INTEGER
  return segment === current ? active : -1
}
