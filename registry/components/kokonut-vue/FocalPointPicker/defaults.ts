export interface FocalPoint {
  /** 0 to 1 from the left. */
  x: number
  /** 0 to 1 from the top. */
  y: number
}

export interface FocalCrop {
  label: string
  /** Width over height. */
  ratio: number
}

export const PHOTO
  = 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1600&h=1067&fit=crop&auto=format&q=80'

export const DEFAULT_CROPS: FocalCrop[] = [
  { label: 'Avatar', ratio: 1 },
  { label: 'Banner', ratio: 16 / 9 },
  { label: 'Story', ratio: 9 / 16 },
]

export const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)'

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

/**
 * The window a cover-fit crop shows, as fractions of the image, centred on
 * the point as far as the edges allow; and the object-position that shows it.
 */
export function cropWindow(point: FocalPoint, imageRatio: number, ratio: number): { left: number, top: number, w: number, h: number, position: string } {
  const w = Math.min(1, ratio / imageRatio)
  const h = Math.min(1, imageRatio / ratio)
  const left = clamp(point.x - w / 2, 0, 1 - w)
  const top = clamp(point.y - h / 2, 0, 1 - h)
  return {
    left,
    top,
    w,
    h,
    position: `${w < 1 ? (left / (1 - w)) * 100 : 50}% ${h < 1 ? (top / (1 - h)) * 100 : 50}%`,
  }
}

export function pct(v: number): string {
  return `${Math.round(v * 100)}%`
}

export const CORNERS = [
  'top-0 left-0 border-t border-l',
  'top-0 right-0 border-t border-r',
  'bottom-0 left-0 border-b border-l',
  'right-0 bottom-0 border-r border-b',
]
