// iOS pushes with a curve close to this; the page settles without bounce.
export const PUSH = { type: 'spring', duration: 0.42, bounce: 0 } as const
export const HEIGHT = { type: 'spring', duration: 0.38, bounce: 0 } as const
export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]
// The page underneath moves a third as far as the one on top.
export const PARALLAX = 0.3
// Let go past this share of the width, or flick faster, and the page pops.
export const POP_DISTANCE = 0.35
export const POP_VELOCITY = 500

export interface Origin {
  /** The tapped row's label, relative to the panel. */
  left: number
  top: number
  height: number
  fontSize: number
}
