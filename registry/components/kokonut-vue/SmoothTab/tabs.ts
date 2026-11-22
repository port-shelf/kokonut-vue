import type { Component, VNode } from 'vue'

/** What a tab's panel can hold: a component, a vnode, plain text, or `null` for an empty panel. */
export type TabNode = Component | VNode | string | null

export interface SwipeTabItem {
  id: string
  title: string
  /** Shown before the title in the tab. A component, such as a lucide icon. */
  icon?: Component
  /** The panel shown for this tab. */
  content?: TabNode
}

export interface TabRect {
  left: number
  width: number
  top: number
  height: number
}

export interface Drag {
  pointerId: number
  startX: number
  startY: number
  startProgress: number
  axis: 'x' | 'y' | null
  width: number
  samples: { x: number, t: number }[]
}

// Past the first or last tab the panel moves this fraction of the drag.
const RUBBER_BAND = 0.35
// A release this fast (px per ms) changes tab however short the drag was.
export const SWIPE_VELOCITY = 0.11
// Movement before deciding between a horizontal swipe and a vertical scroll.
export const AXIS_LOCK = 6
// Release velocity is measured over the last stretch of the drag only.
export const VELOCITY_WINDOW = 100
// A panel one full width away sits at this opacity, so the neighbour reads
// as "next" while it slides in.
export const NEIGHBOUR_OPACITY = 0.35
// Just under critical damping: a firm settle, a hint of overshoot only after
// a fast flick.
export const SPRING = { type: 'spring', stiffness: 420, damping: 38 } as const
export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max)
}

/** The indicator rectangle at a fractional tab position. */
export function indicatorRect(rects: TabRect[], progress: number): TabRect | null {
  const last = rects.length - 1
  if (last < 0) {
    return null
  }
  const p = clamp(progress, 0, last)
  const i = Math.min(Math.floor(p), Math.max(last - 1, 0))
  const a = rects[i]
  const b = rects[Math.min(i + 1, last)]
  if (!(a && b)) {
    return null
  }
  const t = p - i
  let left = lerp(a.left, b.left, t)
  let width = lerp(a.width, b.width, t)
  // Rubber-banding past an end: the pill presses against the wall and gives
  // on the far side instead of sliding out of the track.
  const over = progress < 0 ? -progress : progress - last
  if (over > 0) {
    const squash = width * Math.min(over, 0.5) * 0.4
    width -= squash
    if (progress > last) {
      left += squash
    }
  }
  return { left, width, top: a.top, height: a.height }
}

/** Rubber-bands a raw position that runs past the first or last tab. */
export function rubberBand(raw: number, last: number): number {
  if (raw < 0) {
    return raw * RUBBER_BAND
  }
  if (raw > last) {
    return last + (raw - last) * RUBBER_BAND
  }
  return raw
}
