const WORD = /^\s*\S+\s?/
const TRAILING_SPACE = /\s+$/

/** The next word of a suggestion, with the space around it. */
export function nextWord(ghost: string): string {
  return ghost.match(WORD)?.[0] ?? ghost
}

// The reply the demo completer knows, sentence by sentence. A real app
// would call a model here; this one finds where you are in the script.
const SCRIPT = [
  'Hi Maya,\n\n',
  'Thanks for the update on the launch timeline. ',
  'Thursday works for me, so let\'s move the review to 3pm and keep the rest of the plan as it is. ',
  'I\'ll share the updated deck with the team before then. ',
  'Let me know if anything changes on your side.\n\n',
  'Best,\nSam',
]
const FULL = SCRIPT.join('')

/** Demo completer: matches the end of the text against the script and offers the rest of the sentence. */
export function demoSuggest(text: string): Promise<string | null> {
  return new Promise((resolve) => {
    setTimeout(
      () => {
        // Match the end of what's written against the script, loosely.
        const tail = text.slice(-24).toLowerCase()
        const at = FULL.toLowerCase().lastIndexOf(tail)
        if (!tail.trim() || at < 0) {
          resolve(null)
          return
        }
        const from = at + tail.length
        // Offer up to the end of the current sentence.
        let end = from
        let sum = 0
        for (const part of SCRIPT) {
          sum += part.length
          if (sum > from) {
            end = sum
            break
          }
        }
        const rest = FULL.slice(from, end).replace(TRAILING_SPACE, s =>
          s.includes('\n') ? s : ' ')
        resolve(rest.trim() ? rest : null)
      },
      180 + Math.random() * 220,
    )
  })
}
