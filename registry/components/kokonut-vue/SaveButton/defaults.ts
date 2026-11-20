import type { SaveCollection } from '.'

/** How long the "Saved to" strip stays up when left alone. */
export const STRIP_FOR = 4000

export const DEFAULT_COLLECTIONS: SaveCollection[] = [
  { id: 'weekend', name: 'Weekend trips', count: 12, color: 'bg-orange-400' },
  { id: 'tokyo', name: 'Tokyo 2027', count: 31, color: 'bg-sky-400' },
  { id: 'food', name: 'Places to eat', count: 48, color: 'bg-emerald-400' },
  { id: 'someday', name: 'Someday', count: 7, color: 'bg-violet-400' },
]

export const SWATCHES = [
  'bg-rose-400',
  'bg-amber-300',
  'bg-teal-400',
  'bg-indigo-400',
]

export function defaultCollections(): SaveCollection[] {
  return DEFAULT_COLLECTIONS.map(collection => ({ ...collection }))
}
