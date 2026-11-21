import type { ActivityData } from '.'

export const EASE_OUT = [0.23, 1, 0.32, 1] as const
export const STROKE = 16
// Rings draw one after another, this far apart (s).
export const STAGGER = 0.18
// Time for the first lap; anything past the goal adds up to OVER_S more.
const DRAW_S = 1.2
const OVER_S = 0.6
// More than three laps would just be a solid ring.
const MAX_LAPS = 3

/** Progress in laps (1 = goal), capped so a huge value stays legible. */
export function ratioOf(data: ActivityData): number {
  return data.target > 0
    ? Math.min(Math.max(data.current / data.target, 0), MAX_LAPS)
    : 0
}

/** Duration of one ring's draw; its count-up runs on the same clock. */
export function drawSeconds(ratio: number): number {
  return DRAW_S + OVER_S * Math.min(Math.max(ratio - 1, 0), 1)
}

export interface RingNodes {
  base: SVGCircleElement | null
  lap: SVGCircleElement | null
  cap: SVGGElement | null
  pulse: SVGCircleElement | null
  count: HTMLSpanElement | null
}

/**
 * Write one frame of a ring's draw straight to the DOM: `p` is progress in
 * laps. Past the goal the first lap stays full and a second circle draws
 * the overflow on top of it, led by a shadowed end cap, as on the Watch.
 */
export function paintRing(
  nodes: RingNodes,
  data: Pick<ActivityData, 'size' | 'current'>,
  p: number,
  ratio: number,
): void {
  const radius = (data.size - STROKE) / 2
  const circumference = radius * 2 * Math.PI
  nodes.base?.setAttribute('stroke-dashoffset', `${(1 - Math.min(p, 1)) * circumference}`)
  const over = p > 1
  // How far into the latest lap; a whole number of laps is a full lap.
  const rest = over ? p - Math.floor(p) || 1 : 0
  if (nodes.lap) {
    nodes.lap.setAttribute('stroke-dashoffset', `${(1 - rest) * circumference}`)
    nodes.lap.style.opacity = over ? '1' : '0'
  }
  if (nodes.cap) {
    nodes.cap.style.transform = `rotate(${rest * 360}deg)`
    nodes.cap.style.opacity = over ? '1' : '0'
  }
  if (nodes.count) {
    // Count in step with the ring, landing exactly on the real value.
    nodes.count.textContent = p >= ratio
      ? `${data.current}`
      : `${Math.round((p / ratio) * data.current)}`
  }
}
