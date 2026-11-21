// The dial sweeps 270°, from 7:30 to 4:30 on a clock face.
export const SWEEP = 270
export const START_ANGLE = -135
// How far (deg) the knob can be wound past either end. The pull flattens
// out as it approaches this, so it slows down instead of hitting a wall.
export const MAX_OVERSHOOT = 16
// While dragging, the knob is pulled this much toward the nearest notch,
// which is what makes it feel like it clicks from one step to the next.
export const DETENT_PULL = 0.65
export const MAX_TICKS = 56
// The swell that follows the indicator round the ring: extra length (px)
// at its peak, and how many degrees it spreads either side.
export const WAVE_HEIGHT = 9
export const WAVE_WIDTH = 12
// Pointer movement this close to the centre gives wild angle jumps.
export const DEAD_ZONE = 14
// Below this speed (fraction of the range per second) a release just
// settles into the nearest notch instead of coasting.
export const FLICK_THRESHOLD = 0.4
export const VELOCITY_WINDOW_MS = 80
// Seconds of travel a flick is worth: release speed × COAST = distance coasted.
export const COAST = 0.3
export const SETTLE_SPRING = { type: 'spring', duration: 0.35, bounce: 0.2 } as const
export const EASE_OUT = [0.23, 1, 0.32, 1] as const

export function damp(distance: number, max: number): number {
  return max * (1 - Math.exp(-distance / max))
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function snap(value: number, min: number, step: number): number {
  return Number((Math.round((value - min) / step) * step + min).toFixed(10))
}

export function polar(cx: number, cy: number, radius: number, angle: number): { x: number, y: number } {
  const rad = (angle * Math.PI) / 180
  // Rounded so the server and the browser, whose trig can differ in the
  // last digits, render identical markup.
  return {
    x: Math.round((cx + radius * Math.sin(rad)) * 100) / 100,
    y: Math.round((cy - radius * Math.cos(rad)) * 100) / 100,
  }
}

export function pointerAngle(event: PointerEvent, rect: DOMRect): { angle: number, distance: number } {
  const dx = event.clientX - (rect.left + rect.width / 2)
  const dy = event.clientY - (rect.top + rect.height / 2)
  return {
    angle: (Math.atan2(dx, -dy) * 180) / Math.PI,
    distance: Math.hypot(dx, dy),
  }
}

// navigator.vibrate is a no-op where unsupported (iOS, desktop). On
// Android it gives each notch a faint tick under the finger.
export function hapticTick(): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate(1)
  }
}

// `custom` is the signed offset of the latest change. AnimatePresence hands
// the current value to the leaving glyph too, so it always exits opposite to
// the one coming in.
export const rollVariants = {
  // A full transform string rather than `y`, so Motion can hand the roll to
  // the compositor instead of stepping it on the main thread.
  enter: (offset: number) => ({
    opacity: 0,
    transform: `translateY(${offset}px)`,
    filter: offset === 0 ? 'blur(0px)' : 'blur(2px)',
  }),
  center: { opacity: 1, transform: 'translateY(0px)', filter: 'blur(0px)' },
  exit: (offset: number) => ({
    opacity: 0,
    transform: `translateY(${-offset}px)`,
    filter: offset === 0 ? 'blur(0px)' : 'blur(2px)',
  }),
}

export const ROLL_TRANSITION = { duration: 0.16, ease: [...EASE_OUT] as number[] }
