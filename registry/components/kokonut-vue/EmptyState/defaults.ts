export interface EmptyProject {
  id: number
  name: string
  from: 'new' | 'github'
}

export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]
export const MORPH = { type: 'spring', stiffness: 380, damping: 34 } as const
export const TILE = 'linear-gradient(135deg, #8b5cf6, #ec4899)'
// The tile in a row carries the project's initial, which needs 4.5:1 against white.
export const ROW_TILE = 'linear-gradient(135deg, #7c3aed, #db2777)'
export const IMPORT_MS = 1600

export const REVEAL = {
  hidden: { opacity: 0, y: 6, filter: 'blur(2px)' },
  shown: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.3, ease: EASE_OUT },
  },
}
