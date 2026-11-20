// Drawing and math for HalftoneBackground, ported verbatim from Kokonut UI's halftone-background.

// The loupe's radius in px, and how much finer its screen is.
export const LOUPE = 110
export const LOUPE_DETAIL = 2.2
// The loupe trails the cursor with this time constant, in seconds.
export const LOUPE_LAG = 0.08
// Paper texture: the faintest tone printed everywhere.
export const PAPER = 0.025
export const INTRO_MS = 900

/** How much ink (0 to 1) a point takes, in px. */
export type Field = (x: number, y: number) => number

/**
 * A sphere lit from the upper left, with a soft shadow on the ground. With
 * `light` ink (a dark page) the lit side is printed instead of the shade.
 */
export function sphereField(width: number, height: number, light: boolean): Field {
  // Matches the @3xl breakpoint: beside the copy when wide, above it when not.
  const wide = width >= 768
  const r = wide
    ? Math.min(width, height) * 0.34
    : Math.min(width * 0.34, height * 0.2)
  const cx = wide ? width * 0.7 : width * 0.54
  const cy = height * (wide ? 0.48 : 0.27)
  const sun = { x: -0.55, y: -0.6, z: 0.58 }
  const shadow = {
    x: cx + r * 0.35,
    y: cy + r * 1.02,
    rx: r * 1.15,
    ry: r * 0.24,
  }
  return (x, y) => {
    const nx = (x - cx) / r
    const ny = (y - cy) / r
    const d2 = nx * nx + ny * ny
    if (d2 < 1) {
      const nz = Math.sqrt(1 - d2)
      const lambert = Math.max(nx * sun.x + ny * sun.y + nz * sun.z, 0)
      const brightness = 0.12 + 0.88 * lambert
      return Math.max(light ? brightness : 1 - brightness, PAPER)
    }
    if (light) {
      return PAPER
    }
    const sx = (x - shadow.x) / shadow.rx
    const sy = (y - shadow.y) / shadow.ry
    const s = 1 - Math.sqrt(sx * sx + sy * sy)
    return s > 0 ? Math.max(PAPER, 0.55 * s * s) : PAPER
  }
}

/**
 * An image drawn to cover the box, sampled for its darkness, or for its
 * brightness when printing light ink on a dark page.
 */
export function imageField(
  image: HTMLImageElement,
  width: number,
  height: number,
  light: boolean,
): Field | null {
  const scale = 0.5
  const w = Math.max(1, Math.round(width * scale))
  const h = Math.max(1, Math.round(height * scale))
  const ctx = document
    .createElement('canvas')
    .getContext('2d', { willReadFrequently: true })
  if (!ctx) {
    return null
  }
  ctx.canvas.width = w
  ctx.canvas.height = h
  const fit = Math.max(w / image.naturalWidth, h / image.naturalHeight)
  const dw = image.naturalWidth * fit
  const dh = image.naturalHeight * fit
  ctx.drawImage(image, (w - dw) / 2, (h - dh) / 2, dw, dh)
  let data: Uint8ClampedArray
  try {
    data = ctx.getImageData(0, 0, w, h).data
  }
  catch {
    // A cross-origin image without CORS can't be read.
    return null
  }
  return (x, y) => {
    const i = Math.min(Math.max(Math.round(x * scale), 0), w - 1)
    const j = Math.min(Math.max(Math.round(y * scale), 0), h - 1)
    const k = (j * w + i) * 4
    const lum
      = (0.2126 * data[k]! + 0.7152 * data[k + 1]! + 0.0722 * data[k + 2]!) / 255
    return Math.max(light ? lum : 1 - lum, PAPER)
  }
}

/**
 * Add a rotated grid of dots to the current path, sized by `field`.
 * `grow` scales each dot (0 to 1) for the intro.
 */
export function screen(
  ctx: CanvasRenderingContext2D,
  field: Field,
  options: {
    width: number
    height: number
    cell: number
    angle: number
    grow?: (x: number, y: number) => number
  },
): void {
  const { width, height, cell, angle, grow } = options
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const reach = Math.hypot(width, height) / 2 + cell
  const n = Math.ceil(reach / cell)
  const ox = width / 2
  const oy = height / 2
  const max = cell * 0.5 * 1.18
  for (let j = -n; j <= n; j++) {
    for (let i = -n; i <= n; i++) {
      const x = ox + (i * c - j * s) * cell
      const y = oy + (i * s + j * c) * cell
      if (x < -cell || y < -cell || x > width + cell || y > height + cell) {
        continue
      }
      const r = max * Math.sqrt(field(x, y)) * (grow ? grow(x, y) : 1)
      if (r > 0.25) {
        ctx.moveTo(x + r, y)
        ctx.arc(x, y, r, 0, Math.PI * 2)
      }
    }
  }
}
