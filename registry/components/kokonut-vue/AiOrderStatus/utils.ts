import type { CSSProperties } from 'vue'
import type { DeliveryOrder } from '.'
import type { AiOrderStatusProps } from './AiOrderStatus.vue'

/** A 4×4 Bayer matrix: the order in which pixels switch on as density rises. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

/** An inline SVG of 1-bit pixels, used as a mask so any background color shows through. */
function pixelMask(
  columns: number,
  rows: number,
  densityAt: (row: number) => number,
  cell: number,
): CSSProperties {
  let rects = ''
  for (let y = 0; y < rows; y++) {
    const on = Math.round(densityAt(y) * 16)
    for (let x = 0; x < columns; x++) {
      if (BAYER[(y % 4) * 4 + (x % 4)] < on) {
        rects += `<rect x='${x}' y='${y}' width='1' height='1'/>`
      }
    }
  }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${columns}' height='${rows}' shape-rendering='crispEdges'>${rects}</svg>`
  const image = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
  const size = `${columns * cell}px ${rows * cell}px`
  return {
    maskImage: image,
    WebkitMaskImage: image,
    maskSize: size,
    WebkitMaskSize: size,
    maskPosition: 'left bottom',
    WebkitMaskPosition: 'left bottom',
  }
}

const PARK_ROWS = 28
/** Fades in from the top, denser toward the road below it. */
export const PARK_DITHER: CSSProperties = {
  ...pixelMask(4, PARK_ROWS, row => 0.06 + (row / PARK_ROWS) * 0.44, 2),
  maskRepeat: 'repeat-x',
  WebkitMaskRepeat: 'repeat-x',
}

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const W = 320
export const H = 96
export const ROUTE = 'M28 70 C 72 70, 82 30, 128 30 S 182 72, 226 64 S 270 26, 292 26'
export const START = { x: 28, y: 70 }
export const END = { x: 292, y: 26 }

export const DEMO_ORDER: DeliveryOrder = {
  merchant: 'Bloom & Stem',
  orderId: '4821',
  courier: 'Leo',
  vehicle: 'Grey scooter',
  minutes: 12,
  progress: 0.42,
  arriveAt: '2:14 pm',
}

const DEMO = {
  prompt: 'Where are my flowers?',
  message: 'They’re on the way with Leo. I’ll keep this updated.',
  delivered:
    'Delivered. Leo left them with the concierge, and the card is tucked in the front.',
}

export const STEPS = ['Packed', 'On the way', 'Delivered']

/** The chat text around the card: the demo's only when it's the demo. */
export function shownText(
  text: Pick<AiOrderStatusProps, 'prompt' | 'message' | 'delivered'>,
  isDemo: boolean,
): Pick<AiOrderStatusProps, 'prompt' | 'message' | 'delivered'> {
  if (!isDemo) {
    return text
  }
  return {
    prompt: text.prompt ?? DEMO.prompt,
    message: text.message ?? DEMO.message,
    delivered: text.delivered ?? DEMO.delivered,
  }
}
