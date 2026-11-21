export interface WheelOption {
  value: string
  label: string
}

export interface WheelColumn {
  id: string
  /** Accessible name of the column, e.g. "Hours". */
  label: string
  options: WheelOption[]
  /** Wrap around from the last option to the first. */
  loop?: boolean
  /** Tailwind width class for the column. */
  className?: string
}

function range(count: number, format: (i: number) => string): WheelOption[] {
  return Array.from({ length: count }, (_, i) => ({
    value: String(i),
    label: format(i),
  }))
}

export const DEFAULT_COLUMNS: WheelColumn[] = [
  {
    id: 'hour',
    label: 'Hours',
    loop: true,
    className: 'w-16',
    options: range(12, i => String(i + 1)),
  },
  {
    id: 'minute',
    label: 'Minutes',
    loop: true,
    className: 'w-16',
    options: range(60, i => String(i).padStart(2, '0')),
  },
  {
    id: 'period',
    label: 'AM or PM',
    className: 'w-16',
    options: [
      { value: 'am', label: 'AM' },
      { value: 'pm', label: 'PM' },
    ],
  },
]

export const DEFAULT_VALUE: Record<string, string> = {
  hour: '8',
  minute: '41',
  period: 'am',
}

export const ITEM_HEIGHT = 36
// Each row sits this many degrees further round the drum.
export const ITEM_ANGLE = 20
// Drum radius that makes neighbouring rows touch exactly.
// Rounded so server and browser trig can't disagree in the markup.
export const RADIUS
  = Math.round(
    (ITEM_HEIGHT / 2 / Math.tan((ITEM_ANGLE / 2) * (Math.PI / 180))) * 100,
  ) / 100
// Rows past ±90° face away; render a few either side of that and no more.
export const WINDOW = Math.ceil(90 / ITEM_ANGLE)
export const VIEW_HEIGHT = Math.round(RADIUS * 2) + ITEM_HEIGHT / 2
// A non-looping wheel can be dragged this many rows past either end.
export const MAX_OVERSCROLL = 1.2
export const VELOCITY_WINDOW_MS = 80
export const TAP_SLOP = 4
// Seconds of travel a flick is worth: release speed × COAST = rows coasted.
export const COAST = 0.32

export function mod(n: number, m: number): number {
  return ((n % m) + m) % m
}

export function damp(distance: number, max: number): number {
  return max * (1 - Math.exp(-distance / max))
}

export function hapticTick(): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate(1)
  }
}
