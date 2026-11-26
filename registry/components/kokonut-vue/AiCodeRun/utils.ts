import type { CodeRunBar, CodeRunStatus } from '.'
import { DEMO, DEMO_BARS } from './demo'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const EASE_DRAWER = [0.32, 0.72, 0, 1] as [number, number, number, number]
export const LINE_HEIGHT = 20

/** A 4×4 Bayer matrix: the order in which pixels switch on as density rises. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

type MaskStyle = Record<string, string>

/** An inline SVG of 1-bit pixels, used as a mask so any background color shows through. */
function pixelMask(
  columns: number,
  rows: number,
  densityAt: (row: number) => number,
  cell: number,
): MaskStyle {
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

const BAR_CELL = 2
/** The chart's plot height in px (h-28), so a bar's ramp can match its height. */
const PLOT_HEIGHT = 112
const barMasks = new Map<number, MaskStyle>()
/** Sparse at the top, solid at the base, sized to the bar. */
export function barRows(share: number): number {
  return Math.max(4, Math.round((share * PLOT_HEIGHT) / BAR_CELL))
}

/**
 * An ease-out that lands on whole dither bands, so a bar builds up in
 * pixel steps instead of sliding.
 */
export function pixelEase(rows: number): (t: number) => number {
  // One step per 4x4 dither tile, so each step adds a whole band.
  const steps = Math.max(3, Math.round(rows / 4))
  return (t: number) => Math.round((1 - (1 - t) ** 3) * steps) / steps
}

export function barDither(share: number): MaskStyle {
  const rows = barRows(share)
  let mask = barMasks.get(rows)
  if (!mask) {
    mask = pixelMask(
      4,
      rows,
      row => 0.12 + (row / (rows - 1)) * 0.88,
      BAR_CELL,
    )
    barMasks.set(rows, mask)
  }
  return mask
}

export interface ShownContent {
  prompt?: string
  message?: string
  filename: string
  stdout?: string
  bars: CodeRunBar[]
}

/** What the card shows: the demo's content only when it's the demo. */
export function shownContent(
  props: {
    prompt?: string
    message?: string
    filename?: string
    stdout?: string
    bars?: CodeRunBar[]
  },
  isDemo: boolean,
): ShownContent {
  if (isDemo) {
    return {
      prompt: props.prompt ?? DEMO.prompt,
      message: props.message ?? DEMO.message,
      filename: props.filename ?? DEMO.filename,
      stdout: props.stdout ?? DEMO.stdout,
      bars: props.bars ?? DEMO_BARS,
    }
  }
  return {
    prompt: props.prompt,
    message: props.message,
    stdout: props.stdout,
    filename: props.filename ?? 'script.py',
    bars: props.bars ?? [],
  }
}

/** The card's state from props, in the same shape playback gives. */
export function drivenView(
  status: CodeRunStatus,
  activeLine: number | undefined,
  stdout: string | undefined,
): { current: number, ranUpTo: (i: number) => boolean, printed: boolean } {
  // A failed run keeps its marker on the line that failed.
  const marked = status === 'running' || status === 'error'
  const current = marked && activeLine !== undefined ? activeLine - 1 : -1
  return {
    current,
    ranUpTo: (i: number) => !marked || current < 0 || i < current,
    printed: Boolean(stdout),
  }
}

/** The line number's colour: marked lines take the run's colour. */
export function lineTone(marked: boolean, status: CodeRunStatus): string {
  if (!marked) {
    return 'text-zinc-500 dark:text-zinc-400'
  }
  return status === 'error'
    ? 'text-rose-700 dark:text-rose-400'
    : 'text-violet-600 dark:text-violet-400'
}

export function statusText(status: CodeRunStatus, seconds?: number): string {
  if (status === 'writing') {
    return 'Writing'
  }
  if (status === 'running') {
    return 'Running'
  }
  if (status === 'error') {
    return 'Failed'
  }
  return seconds === undefined ? 'Ran' : `Ran in ${seconds.toFixed(1)}s`
}
