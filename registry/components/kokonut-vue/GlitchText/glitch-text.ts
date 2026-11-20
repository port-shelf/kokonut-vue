/**
 * - `idle`: a burst every 4-9s while on screen, plus on text changes.
 * - `hover`: a burst on pointer enter (or tap), plus on text changes.
 * - `change`: only text changes glitch; the burst is the transition.
 */
export type GlitchTextTrigger = 'idle' | 'hover' | 'change'

export type GlitchTextIntensity = 'subtle' | 'medium' | 'strong'

export type GlitchTextElement = 'span' | 'div' | 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'

export interface Settings {
  /** Horizontal bands the text is cut into. */
  bands: number
  /** Max sideways jump of a band, in em (so it scales with the font). */
  shift: number
  /** Max red/cyan channel offset, in px. */
  split: number
  /** Hard-cut frames per burst. */
  frames: number
  /** Length of one frame, in ms. */
  frame: number
}

export const INTENSITY: Record<GlitchTextIntensity, Settings> = {
  subtle: { bands: 3, shift: 0.05, split: 1, frames: 5, frame: 55 },
  medium: { bands: 4, shift: 0.12, split: 2, frames: 6, frame: 55 },
  strong: { bands: 5, shift: 0.18, split: 3, frames: 7, frame: 50 },
}

export const MAX_BANDS = 5
export const BAND_IDS = Array.from({ length: MAX_BANDS }, (_, i) => `band-${i}`)
export const DEFAULT_ACCENT = 'oklch(0.63 0.24 25)'
export const CYAN = 'oklch(0.78 0.14 205)'
// Each keyframe holds until the next one: a glitch cuts, it doesn't glide.
const HOLD = 'steps(1, end)'
export const FIRST_IDLE = 1200
export const IDLE_MIN = 4000
export const IDLE_SPREAD = 5000
// Chance that a band stays put on a given frame, so the cut reads as broken
// signal rather than a uniform shake.
const STILL_CHANCE = 0.3

export function round(n: number): number {
  return Math.round(n * 1000) / 1000
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Keyframes that hold each value for one frame, then end on the last one. */
export function held(frames: Keyframe[]): Keyframe[] {
  return [
    ...frames.map((k, i) => ({ ...k, offset: i / frames.length, easing: HOLD })),
    { ...frames.at(-1), offset: 1 },
  ]
}

/** Random band boundaries from 0 to 100%, no band much thinner than another. */
export function randomCuts(count: number): number[] {
  const weights = Array.from({ length: count }, () => 0.55 + Math.random())
  const total = weights.reduce((a, b) => a + b, 0)
  const cuts = [0]
  for (const w of weights) {
    cuts.push(round((cuts.at(-1) ?? 0) + (w / total) * 100))
  }
  return cuts
}

export function jump(max: number): number {
  if (Math.random() < STILL_CHANCE) {
    return 0
  }
  const sign = Math.random() < 0.5 ? -1 : 1
  return round(sign * (0.25 + 0.75 * Math.random()) * max)
}

/** Sideways positions of one band: off on frame one, home on the last. */
export function bandPath(s: Settings, forceMove: boolean): number[] {
  return Array.from({ length: s.frames }, (_, f) => {
    if (f === s.frames - 1) {
      return 0
    }
    const x = jump(s.shift)
    return f === 0 && forceMove && x === 0 ? round(s.shift * 0.6) : x
  })
}

export interface Shown {
  /** Text the bands show first during a change burst. */
  from: string | null
  to: string
  /** Bumped on every text change. */
  id: number
}
