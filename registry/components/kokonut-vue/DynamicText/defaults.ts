import type { DynamicTextMode, Greeting } from './dynamic-text'

export const MORPH_WORDS: string[] = ['Create', 'Iterate', 'Repeat', 'Ship']
export const DECODE_WORDS: string[] = ['Hello, world', 'Build 4096 ready', 'All systems go']
export const GREETINGS: Greeting[] = [
  { text: 'Hello', lang: 'en' },
  { text: 'こんにちは', lang: 'ja' },
  { text: 'Bonjour', lang: 'fr' },
  { text: 'Hola', lang: 'es' },
  { text: '안녕하세요', lang: 'ko' },
  { text: 'Ciao', lang: 'it' },
  { text: 'Hallo', lang: 'de' },
  { text: 'Hello', lang: 'en' },
]

export const DEFAULT_WORDS: Record<DynamicTextMode, (string | Greeting)[]> = {
  morph: MORPH_WORDS,
  decode: DECODE_WORDS,
  cycle: GREETINGS,
}
export const DEFAULT_INTERVAL: Record<DynamicTextMode, number> = {
  morph: 2200,
  decode: 2800,
  cycle: 900,
}
