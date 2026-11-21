import type { LightboxImage } from '.'

export const EASE = [0.23, 1, 0.32, 1] as const
export const OPEN = { type: 'spring', duration: 0.5, bounce: 0.12 } as const
export const CLOSE = { type: 'spring', duration: 0.42, bounce: 0.08 } as const
export const SETTLE = { type: 'spring', duration: 0.35, bounce: 0.2 } as const
// The open image keeps this much room around it, and below for the caption.
const MARGIN = 48
const MARGIN_SMALL = 12
const CAPTION_ROOM = 56
const OPEN_RADIUS = 10
// Drag thresholds: distance in px, speed in px/ms.
export const DISMISS_DISTANCE = 110
export const DISMISS_SPEED = 0.55
export const SWIPE_SPEED = 0.45
export const AXIS_LOCK = 6

export interface Rect {
  left: number
  top: number
  width: number
  height: number
}

export interface Frame {
  x: number
  y: number
  scale: number
  clip: string
}

/** Where an image of this size sits when open, fitted to the window. */
export function fitRect(image: LightboxImage): Rect {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const margin = vw < 640 ? MARGIN_SMALL : MARGIN
  const maxW = vw - margin * 2
  const maxH = vh - margin * 2 - CAPTION_ROOM
  const scale = Math.min(maxW / image.width, maxH / image.height)
  const width = image.width * scale
  const height = image.height * scale
  return {
    left: (vw - width) / 2,
    top: (vh - CAPTION_ROOM - height) / 2,
    width,
    height,
  }
}

export function openClip(): string {
  return `inset(0px 0px 0px 0px round ${OPEN_RADIUS}px)`
}

/**
 * The transform and crop that make the open image look exactly like its
 * thumbnail: scaled down to the thumbnail's cover size, moved onto it, and
 * cropped to its box. Animating from here to identity is the whole trick.
 */
export function thumbFrame(
  open: Rect,
  thumb: DOMRect,
  image: LightboxImage,
  radius: number,
): Frame {
  const imageRatio = image.width / image.height
  const thumbRatio = thumb.width / thumb.height
  const coverWidth
    = imageRatio > thumbRatio ? thumb.height * imageRatio : thumb.width
  const scale = coverWidth / open.width
  const insetX = (open.width - thumb.width / scale) / 2
  const insetY = (open.height - thumb.height / scale) / 2
  return {
    x: thumb.left + thumb.width / 2 - (open.left + open.width / 2),
    y: thumb.top + thumb.height / 2 - (open.top + open.height / 2),
    scale,
    clip: `inset(${insetY}px ${insetX}px ${insetY}px ${insetX}px round ${radius / scale}px)`,
  }
}

export function isVisible(rect: DOMRect): boolean {
  return (
    rect.bottom > 0
    && rect.top < window.innerHeight
    && rect.right > 0
    && rect.left < window.innerWidth
  )
}
