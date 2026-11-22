export interface Level {
  label: string
  /** The face's color. */
  color: string
  /** The picked pill's color: the face's color, darkened where the white icon on it would be under 3:1. */
  pill: string
  /** How far the mouth bends: below 0 frowns, above 0 smiles. */
  mouth: number
  /** Brows tilt up in the middle when sad; 0 hides them. */
  brow: number
  /** Eye height; small when the face is grinning. */
  eye: number
}

export const LEVELS: Level[] = [
  { label: 'Awful', color: '#f43f5e', pill: '#f43f5e', mouth: -13, brow: 6, eye: 6 },
  { label: 'Meh', color: '#f97316', pill: '#ea580c', mouth: -6, brow: 3, eye: 6 },
  { label: 'Okay', color: '#a1a1aa', pill: '#71717a', mouth: 0, brow: 0, eye: 6 },
  { label: 'Good', color: '#0ea5e9', pill: '#0284c7', mouth: 9, brow: 0, eye: 5.5 },
  { label: 'Love it', color: '#10b981', pill: '#059669', mouth: 17, brow: 0, eye: 3 },
]

export const LOW_REASONS = [
  'Hard to follow',
  'Missing an example',
  'Out of date',
  'Code didn\'t work',
]
export const HIGH_REASONS = ['Clear steps', 'Good examples', 'Found it fast']

export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]
export const FACE = { type: 'spring', stiffness: 400, damping: 30 } as const
export const SLIDE = { type: 'spring', stiffness: 500, damping: 38 } as const
export const MIDDLE = 2

export const CHIP = {
  hidden: { opacity: 0, y: 4, filter: 'blur(2px)' },
  shown: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.22, ease: EASE_OUT },
  },
}

export function mouthPath(bend: number): string {
  return `M33 64 Q50 ${64 + bend} 67 64`
}

export function browPath(side: -1 | 1, tilt: number): string {
  const outer = side === -1 ? 26 : 74
  const inner = side === -1 ? 42 : 58
  return `M${outer} ${30 + tilt * 0.4} L${inner} ${30 - tilt}`
}
