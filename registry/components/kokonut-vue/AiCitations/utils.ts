import type { CitationSource } from '.'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const CARD_WIDTH = 288
export const OPEN_DELAY_MS = 120
export const CLOSE_DELAY_MS = 90
/** After a preview closes, the next one within this window opens at once. */
export const WARM_MS = 400
/** Height to assume for a preview that hasn't been measured yet. */
export const CARD_GUESS = 200
const WWW = /^www\./
export const LAST_WORD = /\S+\s*$/
/** A no-break space: it ties the chip to the last word before it. */
export const NBSP = String.fromCharCode(160)

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(WWW, '')
  }
  catch {
    return url
  }
}

export function siteOf(source: CitationSource): string {
  return source.site ?? hostOf(source.url)
}

/** Soft tints for the monograms. A site keeps its tint everywhere it shows. */
export const MONOGRAM_TINTS = [
  'bg-sky-100 text-sky-700 dark:bg-sky-400/20 dark:text-sky-200',
  'bg-orange-100 text-orange-700 dark:bg-orange-400/20 dark:text-orange-200',
  'bg-violet-100 text-violet-700 dark:bg-violet-400/20 dark:text-violet-200',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-200',
  'bg-rose-100 text-rose-700 dark:bg-rose-400/20 dark:text-rose-200',
]

/** One tint per site, in the order the sites are listed. */
export function siteTints(sources: CitationSource[]): Map<string, string> {
  const tints = new Map<string, string>()
  for (const source of sources) {
    const site = siteOf(source)
    if (!tints.has(site)) {
      tints.set(site, MONOGRAM_TINTS[tints.size % MONOGRAM_TINTS.length])
    }
  }
  return tints
}

/** The sources an id list points at, skipping unknown ids. */
export function resolve(ids: string[] | undefined, byId: Map<string, CitationSource>): CitationSource[] {
  return (ids ?? [])
    .map(id => byId.get(id))
    .filter((source): source is CitationSource => Boolean(source))
}
