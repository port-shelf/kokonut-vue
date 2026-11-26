import type { AgentLane, AgentStep, ToolKind } from '.'

/** A step with its end filled in: an open step ends just after `now`. */
export type PlacedStep = AgentStep & { end: number }
export type PlacedLane = Omit<AgentLane, 'steps'> & { steps: PlacedStep[] }

/** Keeps open steps running: their bar reaches `now`, never past it. */
export const OPEN_MARGIN = 0.001

export function placeLanes(lanes: AgentLane[], elapsed?: number): PlacedLane[] {
  return lanes.map(lane => ({
    ...lane,
    steps: lane.steps.map(step => ({
      ...step,
      end:
        step.end
        ?? (elapsed === undefined ? step.start + 1 : elapsed + OPEN_MARGIN),
    })),
  }))
}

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

/** Reading is a dithered tint of searching, and thinking is sparse grey. */
export const TOOL_DITHER: Partial<Record<ToolKind, MaskStyle>> = {
  think: pixelMask(4, 4, () => 0.375, 2),
  read: pixelMask(4, 4, () => 0.5, 2),
}

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const LANE_H = 36
export const TICK = 2

export const TOOL_STYLE: Record<ToolKind, string> = {
  think: 'bg-zinc-500 dark:bg-zinc-400',
  search: 'bg-teal-600 dark:bg-teal-500',
  read: 'bg-teal-600 dark:bg-teal-500',
  write: 'bg-zinc-900 dark:bg-zinc-100',
}

export const TOOL_NAME: Record<ToolKind, string> = {
  think: 'Thinking',
  search: 'Search',
  read: 'Read',
  write: 'Write',
}

export const LEGEND_TOOLS: ToolKind[] = ['search', 'read', 'think', 'write']

export const clamp01 = (n: number): number => Math.min(1, Math.max(0, n))

export const formatTime = (s: number): string => `${s.toFixed(1)}s`

export const laneEnd = (lane: PlacedLane): number => lane.steps.at(-1)?.end ?? 0

export function statusLine(done: boolean, running: number, now: number, total: number): string {
  if (done) {
    return `Done in ${formatTime(total)}`
  }
  if (running > 0) {
    return `${running} ${running === 1 ? 'agent' : 'agents'} working · ${formatTime(now)}`
  }
  return now === 0 ? 'Ready' : `Lead agent · ${formatTime(now)}`
}

export function playButtonLabel(done: boolean, playing: boolean): string {
  if (done) {
    return 'Replay run'
  }
  return playing ? 'Pause' : 'Play'
}

/** How much of the answer shows: all of it live, typed out in playback. */
export function writtenAnswer(
  answer: string,
  writing: PlacedStep | undefined,
  now: number,
  live: boolean,
): string {
  if (!writing || now < writing.start) {
    return ''
  }
  if (live) {
    return answer
  }
  const share = clamp01((now - writing.start) / (writing.end - writing.start))
  return answer.slice(0, Math.round(answer.length * share))
}
