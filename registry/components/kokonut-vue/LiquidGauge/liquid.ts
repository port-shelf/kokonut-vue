/*
 * Constants and drawing helpers of the liquid simulation.
 * Ported from Kokonut UI's liquid-gauge (https://kokonutui.com/docs/cards/liquid-gauge, MIT).
 */

// The surface is a row of columns joined by springs. Each column bobs
// around the fill line and pulls on its neighbours, so a push travels.
export const COLUMNS = 28
// Simulation, in px and seconds, on a fixed step.
export const STEP = 1 / 120
export const SPREAD = 2600
export const RESTORE = 18
export const SURFACE_DAMPING = 2.2
// The fill line follows the value on an underdamped spring, so a big change
// overshoots a little and settles, like a poured glass.
export const LEVEL_STIFFNESS = 90
export const LEVEL_DAMPING = 11
// How hard a sideways drag rocks the liquid, and how hard the pointer
// stirs it when moving through it.
export const SLOSH = 4.5
export const STIR = 20
export const MAX_WAVE = 26
// The meniscus: a lighter band riding just above the surface.
export const RIM = 3
// Bubbles rise while the level is climbing.
export const BUBBLES = 10
export const BUBBLE_RATE = 0.06
export const REST_EPSILON = 0.02

export interface Bubble {
  x: number
  y: number
  r: number
  speed: number
  phase: number
  alive: boolean
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

export function haptic(): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator)
    navigator.vibrate(6)
}

export function surfacePolygon(heights: Float64Array, levelY: number, width: number, height: number, lift: number): string {
  let points = ''
  for (let i = 0; i < COLUMNS; i++) {
    const x = (i / (COLUMNS - 1)) * width
    const y = clamp(levelY + heights[i] - lift, -40, height + 40)
    points += `${x.toFixed(1)}px ${y.toFixed(1)}px,`
  }
  return `polygon(${points}${width}px ${height + 40}px,0px ${height + 40}px)`
}

export function flatPolygon(value: number, lift = 0): string {
  const top = 100 - value
  return `polygon(0% calc(${top}% - ${lift}px),100% calc(${top}% - ${lift}px),100% 100%,0% 100%)`
}

export function drawBubbles(bubbles: Bubble[], nodes: (HTMLSpanElement | null)[], time: number): void {
  bubbles.forEach((bubble, i) => {
    const node = nodes[i]
    if (!node)
      return
    if (!bubble.alive) {
      node.style.opacity = '0'
      return
    }
    const sway = Math.sin(time * 7 + bubble.phase) * 2.5
    node.style.opacity = '1'
    node.style.transform = `translate3d(${(bubble.x + sway - bubble.r).toFixed(1)}px,${(bubble.y - bubble.r).toFixed(1)}px,0) scale(${(bubble.r / 4).toFixed(3)})`
  })
}

export function setText(nodes: (HTMLSpanElement | null)[], text: string): void {
  for (const node of nodes) {
    if (node)
      node.textContent = text
  }
}
