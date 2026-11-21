export const EASE_OUT = [0.23, 1, 0.32, 1] as const
export const GLIDE = { type: 'spring', stiffness: 260, damping: 32 } as const
/** The drawn town, in px. */
export const W = 1200
export const H = 1080
/** Map pixels walked in a minute. */
export const WALK = 70
/** A pickup this close to a crossing is named by the crossing. */
const CORNER = 30
export const KEY_STEP = 64
/** The town is drawn at this scale, so a few blocks fit around the pin. */
export const ZOOM = 0.62

export interface Street {
  name: string
  width: number
  from: [number, number]
  to: [number, number]
}

export interface Stop {
  x: number
  y: number
  s: number
  t: number
}

export interface Lot {
  x: number
  y: number
  w: number
  h: number
}

export const AVENUES = [
  'Mercer Ave',
  'Hudson Ave',
  'Grand Ave',
  'Orchard Ave',
  'Bowery',
]
export const AVENUE_X = [180, 380, 580, 780, 980]
export const CROSS_Y = [120, 280, 440, 600, 760, 920]

export const STREETS: Street[] = [
  ...AVENUES.map(
    (name, i): Street => ({
      name,
      width: 12,
      from: [AVENUE_X[i], 0],
      to: [AVENUE_X[i], H],
    }),
  ),
  ...CROSS_Y.map(
    (y, i): Street => ({
      name: `${['1st', '2nd', '3rd', '4th', '5th', '6th'][i]} St`,
      width: 8,
      from: [0, y],
      to: [W, y],
    }),
  ),
  { name: 'Broadway', width: 12, from: [120, 1020], to: [1140, 60] },
]

/** No pickups in the river or the park. */
export const RIVER_X = 112
export const PARK = { x: 598, y: 456, w: 166, h: 128 }
export const YOU: [number, number] = [470, 660]

function inPark(x: number, y: number): boolean {
  return x > PARK.x - 4
    && x < PARK.x + PARK.w + 4
    && y > PARK.y - 4
    && y < PARK.y + PARK.h + 4
}

/** Points along every street where a car can stop. */
const STOPS: Stop[] = STREETS.flatMap((street, s) => {
  const [x0, y0] = street.from
  const [x1, y1] = street.to
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6)
  const out: Stop[] = []
  for (let k = 0; k <= steps; k++) {
    const t = k / steps
    const x = x0 + (x1 - x0) * t
    const y = y0 + (y1 - y0) * t
    if (x > RIVER_X + 14 && !inPark(x, y) && y > 20 && y < H - 20) {
      out.push({ x, y, s, t })
    }
  }
  return out
})

export function nearestStop(x: number, y: number): Stop {
  let best = STOPS[0]
  let bestD = Number.POSITIVE_INFINITY
  for (const stop of STOPS) {
    const d = (stop.x - x) ** 2 + (stop.y - y) ** 2
    if (d < bestD) {
      bestD = d
      best = stop
    }
  }
  return best
}

function distanceTo(street: Street, x: number, y: number): number {
  const [x0, y0] = street.from
  const [x1, y1] = street.to
  const dx = x1 - x0
  const dy = y1 - y0
  const t = Math.max(
    0,
    Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)),
  )
  return Math.hypot(x0 + dx * t - x, y0 + dy * t - y)
}

/** "Grand Ave & 3rd St" at a corner, "214 Grand Ave" along the block. */
export function addressFor(stop: Stop): string {
  const street = STREETS[stop.s]
  const corner = STREETS.find(
    (other, i) => i !== stop.s && distanceTo(other, stop.x, stop.y) < CORNER,
  )
  if (corner) {
    return `${street.name} & ${corner.name}`
  }
  const number = 100 + Math.round(stop.t * 220) * 2
  return `${number} ${street.name}`
}

/** Split a block into lots and leave a few empty, like a real one. */
function lotsIn(block: Lot, rand: () => number, out: Lot[]): void {
  const cols = block.w > 120 ? 3 : 2
  const rows = block.h > 100 ? 2 : 1
  const gap = 8
  const lw = (block.w - gap * (cols - 1)) / cols
  const lh = (block.h - gap * (rows - 1)) / rows
  for (let a = 0; a < cols; a++) {
    for (let b = 0; b < rows; b++) {
      const shrink = rand() * 0.25
      if (rand() > 0.25) {
        out.push({
          x: block.x + a * (lw + gap),
          y: block.y + b * (lh + gap),
          w: lw * (1 - shrink),
          h: lh * (1 - shrink * 0.6),
        })
      }
    }
  }
}

/** A seeded town of buildings, so every block has a little texture. */
function buildings(): Lot[] {
  let seed = 7
  const rand = (): number => {
    seed = (seed * 9301 + 49_297) % 233_280
    return seed / 233_280
  }
  const xs = [RIVER_X + 14, ...AVENUE_X, W]
  const ys = [0, ...CROSS_Y, H]
  const out: Lot[] = []
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < ys.length - 1; j++) {
      const block = {
        x: xs[i] + 14,
        y: ys[j] + 12,
        w: xs[i + 1] - xs[i] - 28,
        h: ys[j + 1] - ys[j] - 24,
      }
      const open = inPark(block.x + block.w / 2, block.y + block.h / 2)
      if (block.w >= 20 && block.h >= 20 && !open) {
        lotsIn(block, rand, out)
      }
    }
  }
  return out
}

export const BUILDINGS = buildings()
/** Where the pickup starts: the curb a block or so from you. */
export const START = nearestStop(YOU[0] + 110, YOU[1] + 40)
