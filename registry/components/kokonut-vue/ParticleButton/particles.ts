export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  spin: number
  w: number
  h: number
}

export const PARTICLE_COUNT = 18
/** px per ms². */
export const GRAVITY = 0.0016
/** Fraction of velocity lost per ms. */
export const DRAG = 0.0022
export const LIFETIME = 650
/** Room around the button the canvas can draw into. */
export const BLEED = 64

export function createParticles(originX: number, width: number): Particle[] {
  return Array.from({ length: PARTICLE_COUNT }, (_, i) => {
    // Spread across the top edge, biased toward the press point.
    const spread = (Math.random() - 0.5) * Math.min(width, 120)
    const x = Math.min(Math.max(originX + spread, 4), width - 4)
    const side = x < width / 2 ? -1 : 1
    const speed = 0.18 + Math.random() * 0.22
    const angle = -Math.PI / 2 + side * Math.random() * 0.9
    const isChip = i % 3 === 0
    return {
      x,
      y: 0,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.02,
      w: isChip ? 5 : 3,
      h: isChip ? 2 : 3,
    }
  })
}
