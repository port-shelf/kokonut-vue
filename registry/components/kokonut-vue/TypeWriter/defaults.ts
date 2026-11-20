import type { TypewriterSequence } from './typewriter'

export const DEFAULT_SEQUENCES: TypewriterSequence[] = [
  { text: 'Typewriter', deleteAfter: true },
  { text: 'Multiple Words', deleteAfter: true },
  { text: 'Auto Loop', deleteAfter: false },
]
