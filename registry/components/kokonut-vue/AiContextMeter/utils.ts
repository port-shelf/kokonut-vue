import type { ContextSegment } from '.'

/** A 4×4 Bayer matrix: the order in which pixels switch on as density rises. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

/** An inline SVG of 1-bit pixels, used as a mask so any background color shows through. */
export function pixelMask(
  columns: number,
  rows: number,
  densityAt: (row: number) => number,
  cell: number,
): Record<string, string> {
  let rects = ''
  for (let y = 0; y < rows; y++) {
    const on = Math.round(densityAt(y) * 16)
    for (let x = 0; x < columns; x++) {
      if (BAYER[(y % 4) * 4 + (x % 4)]! < on) {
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

export const FREE_DITHER = pixelMask(4, 4, () => 0.25, 2)
export const LIMIT_DITHER = pixelMask(4, 4, () => 0.25, 2)
export const FREE_SWATCH = pixelMask(4, 4, () => 0.5, 1)

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const FALLBACK_COLORS = [
  'bg-zinc-300 dark:bg-zinc-600',
  'bg-zinc-400 dark:bg-zinc-500',
  'bg-zinc-600 dark:bg-zinc-400',
  'bg-zinc-900 dark:bg-zinc-100',
]

export const DEMO_BASE: ContextSegment[] = [
  { id: 'system', label: 'System prompt', tokens: 3100 },
  { id: 'tools', label: 'Tools', tokens: 14_200 },
  { id: 'files', label: 'Files', tokens: 38_600 },
]
export const DEMO_START_MESSAGES = 61_000
export const DEMO_TICK_MS = 1100
export const AUTO_COMPACT_DELAY_MS = 1400
export const SUMMARY_TOKENS = 5800

export const DEMO_COLORS: Record<string, string> = {
  system: 'bg-zinc-300 dark:bg-zinc-500',
  tools: 'bg-violet-400 dark:bg-violet-400',
  files: 'bg-orange-400 dark:bg-orange-400',
  summary: 'bg-sky-300 dark:bg-sky-700',
  messages: 'bg-sky-500 dark:bg-sky-400',
}

export function formatTokens(tokens: number): string {
  return tokens >= 1000
    ? `${(tokens / 1000).toFixed(tokens >= 10_000 ? 0 : 1)}k`
    : `${Math.round(tokens)}`
}

export function percent(value: number): string {
  return `${value.toFixed(1)}%`
}

export function levelColor(share: number, compactAt: number): string {
  // Dark enough to read at 12px on the light bar (amber-500 was 2:1).
  if (share >= compactAt + (1 - compactAt) / 2) {
    return 'text-red-700 dark:text-red-400'
  }
  if (share >= compactAt - 0.1) {
    return 'text-orange-800 dark:text-orange-400'
  }
  return 'text-zinc-900 dark:text-zinc-100'
}
