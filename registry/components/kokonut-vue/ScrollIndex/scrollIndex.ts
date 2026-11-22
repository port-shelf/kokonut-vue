/*
 * Scroll index engine: measures the headings, paints the rail, and handles hover, drag and jump.
 * Ported from Kokonut UI's scroll-index (https://kokonutui.com/docs/navigation/scroll-index, MIT).
 */

export interface IndexSection {
  text: string
  level: number
  pos: number
}

export interface ScrollIndexOptions {
  box: HTMLElement
  content: HTMLElement
  rail: HTMLElement
  head: HTMLElement
  label: HTMLElement
  /** The tick buttons, kept by the component; read on every paint. */
  ticks: (HTMLButtonElement | null)[]
  selector: string
  scroller: 'self' | 'window'
  /** Called with the sections found each time the content is measured. */
  onSections: (sections: IndexSection[]) => void
}

export interface ScrollIndexEngine {
  jump: (index: number) => void
  show: (index: number) => void
  dispose: () => void
}

interface Section extends IndexSection {
  el: HTMLElement
  /** Scroll position that brings the heading to the top. */
  at: number
}

interface Drag {
  id: number
  moved: boolean
  y: number
  t: number
  v: number
}

// The rail is this tall at most, in px; ticks sit at the scroll position of
// their heading, so long sections leave long gaps.
export const RAIL = 280
// Headings land this far below the top edge when jumped to.
const OFFSET = 16
// Ticks swell near the pointer like a dock: peak width and reach, in px.
const SWELL = 1.6
const REACH = 26
// A drag let go this close to a tick (after its momentum) settles on it.
const SNAP = 18
// How long the flashed section name stays up after scrolling into it.
const FLASH = 900

function easeInOut(t: number): number {
  return t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2
}

/** Marks each tick ahead, current or passed, and keeps one tab stop. */
function markTicks(ticks: (HTMLButtonElement | null)[], active: number): void {
  ticks.forEach((tick, i) => {
    if (!tick) {
      return
    }
    // The section being read is marked apart from the ones passed.
    let state = 'ahead'
    if (i === active) {
      state = 'current'
    }
    else if (i < active) {
      state = 'passed'
    }
    tick.dataset.state = state
    // One tab stop for the whole rail, on the section being read; the arrow
    // keys move between the rest.
    tick.tabIndex = i === Math.max(active, 0) ? 0 : -1
    if (i === active) {
      tick.setAttribute('aria-current', 'location')
    }
    else {
      tick.removeAttribute('aria-current')
    }
  })
}

export function createScrollIndex(options: ScrollIndexOptions): ScrollIndexEngine {
  const { box, content, rail, head, label, ticks, selector, onSections } = options
  const usesWindow = options.scroller === 'window'
  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches

  let list: Section[] = []
  let start = 0
  let end = 1
  let active = -1
  let height = RAIL
  let raf = 0
  let tween = 0
  let flashTimer = 0
  let painted = false
  let hover: number | null = null
  let drag: Drag | null = null
  const swell: number[] = []

  const getScroll = (): number => (usesWindow ? window.scrollY : box.scrollTop)
  const setScroll = (value: number): void => {
    if (usesWindow) {
      window.scrollTo(0, value)
    }
    else {
      box.scrollTop = value
    }
  }

  const measure = (): void => {
    const scroll = getScroll()
    if (usesWindow) {
      const top = content.getBoundingClientRect().top + scroll
      start = Math.max(top - OFFSET, 0)
      end = Math.max(
        top + content.offsetHeight - window.innerHeight,
        start + 1,
      )
    }
    else {
      start = 0
      end = Math.max(box.scrollHeight - box.clientHeight, 1)
    }
    const origin = usesWindow ? 0 : box.getBoundingClientRect().top - scroll
    list = Array.from(content.querySelectorAll<HTMLElement>(selector)).map(
      (el) => {
        const at = Math.min(
          Math.max(
            el.getBoundingClientRect().top + scroll - origin - OFFSET,
            start,
          ),
          end,
        )
        return {
          el,
          text: el.textContent?.trim() ?? '',
          level: Number(el.tagName.slice(1)) || 2,
          at,
          pos: (at - start) / (end - start),
        }
      },
    )
    height = rail.clientHeight || RAIL
    onSections(list.map(({ text, level, pos }) => ({ text, level, pos })))
  }

  const fraction = (): number =>
    Math.min(Math.max((getScroll() - start) / (end - start), 0), 1)

  const nearest = (y: number): { index: number, distance: number } => {
    let best = -1
    let distance = Number.POSITIVE_INFINITY
    list.forEach((s, i) => {
      const d = Math.abs(s.pos * height - y)
      if (d < distance) {
        distance = d
        best = i
      }
    })
    return { index: best, distance }
  }

  const placeLabel = (index: number, visible: boolean): void => {
    const section = list[index]
    if (!section) {
      label.style.opacity = '0'
      return
    }
    if (label.textContent !== section.text) {
      label.textContent = section.text
    }
    label.style.transform = `translate3d(0, ${(section.pos * height).toFixed(1)}px, 0) translateY(-50%)`
    label.style.opacity = visible ? '1' : '0'
  }

  /** Section the reader is in: the last heading at or above the top. */
  const current = (): number => {
    const scroll = getScroll() + 1
    let index = -1
    for (let i = 0; i < list.length; i++) {
      if (list[i].at <= scroll) {
        index = i
      }
    }
    return index
  }

  const paint = (): void => {
    raf = 0
    head.style.transform = `translate3d(0, ${(fraction() * height).toFixed(1)}px, 0)`
    const now = current()
    if (now !== active) {
      active = now
      markTicks(ticks, active)
      // Scrolling into a new section names it briefly.
      if (painted && hover === null && !drag && active >= 0) {
        placeLabel(active, true)
        window.clearTimeout(flashTimer)
        flashTimer = window.setTimeout(() => {
          if (hover === null && !drag) {
            label.style.opacity = '0'
          }
        }, FLASH)
      }
    }
    // Ticks ease toward their swell, so the magnification follows the
    // pointer smoothly instead of jumping.
    let moving = false
    ticks.forEach((tick, i) => {
      if (!tick) {
        return
      }
      const y = (list[i]?.pos ?? 0) * height
      const target
        = hover === null || reduceMotion
          ? 1
          : 1 + SWELL * Math.exp(-((hover - y) ** 2) / (2 * REACH * REACH))
      const value = (swell[i] ?? 1) + (target - (swell[i] ?? 1)) * 0.35
      swell[i] = Math.abs(value - target) < 0.005 ? target : value
      moving ||= swell[i] !== target
      tick.style.setProperty('--swell', swell[i].toFixed(3))
    })
    painted = true
    if (moving) {
      schedule()
    }
  }

  function schedule(): void {
    if (!raf) {
      raf = requestAnimationFrame(paint)
    }
  }

  const stopTween = (): void => {
    cancelAnimationFrame(tween)
    tween = 0
  }

  const scrollTo = (target: number): void => {
    stopTween()
    const from = getScroll()
    const to = Math.min(Math.max(target, 0), usesWindow ? 1e9 : end)
    if (reduceMotion || Math.abs(to - from) < 2) {
      setScroll(to)
      return
    }
    const duration = Math.min(
      Math.max(260 + Math.abs(to - from) * 0.12, 300),
      650,
    )
    const begin = performance.now()
    const step = (now: number): void => {
      const t = Math.min((now - begin) / duration, 1)
      setScroll(from + (to - from) * easeInOut(t))
      tween = t < 1 ? requestAnimationFrame(step) : 0
    }
    tween = requestAnimationFrame(step)
  }

  const jump = (index: number): void => {
    const section = list[index]
    if (section) {
      scrollTo(section.at)
    }
  }

  const show = (index: number): void => {
    hover = (list[index]?.pos ?? 0) * height
    placeLabel(index, true)
    schedule()
  }

  const railY = (event: PointerEvent): number =>
    Math.min(
      Math.max(event.clientY - rail.getBoundingClientRect().top, 0),
      height,
    )

  const scrub = (y: number): void =>
    setScroll(start + (y / height) * (end - start))

  const onDown = (event: PointerEvent): void => {
    if (drag || event.button !== 0) {
      return
    }
    event.preventDefault()
    rail.setPointerCapture(event.pointerId)
    stopTween()
    const y = railY(event)
    drag = { id: event.pointerId, moved: false, y, t: event.timeStamp, v: 0 }
    hover = y
    rail.dataset.dragging = ''
    placeLabel(nearest(y).index, true)
    schedule()
  }

  const onMove = (event: PointerEvent): void => {
    const y = railY(event)
    if (drag && event.pointerId === drag.id) {
      const dt = Math.max(event.timeStamp - drag.t, 1)
      drag.v = drag.v * 0.4 + ((y - drag.y) / dt) * 0.6
      drag.moved ||= Math.abs(y - drag.y) > 3
      drag.y = y
      drag.t = event.timeStamp
      if (drag.moved) {
        // Dragging the rail scrubs the page under it.
        scrub(y)
      }
    }
    else if (event.pointerType !== 'mouse') {
      return
    }
    hover = y
    placeLabel(nearest(y).index, true)
    schedule()
  }

  const onUp = (event: PointerEvent): void => {
    if (!drag || event.pointerId !== drag.id) {
      return
    }
    const { moved, y, v } = drag
    drag = null
    delete rail.dataset.dragging
    if (event.pointerType !== 'mouse') {
      hover = null
      placeLabel(-1, false)
    }
    // Where the flick was heading, then the tick nearest that.
    const projected = moved ? y + v * 120 : y
    const hit = nearest(projected)
    if (hit.index >= 0 && (!moved || hit.distance < SNAP)) {
      jump(hit.index)
    }
    schedule()
  }

  const onLeave = (): void => {
    if (drag) {
      return
    }
    hover = null
    placeLabel(-1, false)
    schedule()
  }

  const scrollTarget: HTMLElement | Window = usesWindow ? window : box
  const onScroll = (): void => schedule()
  // Any scroll input of the reader's own cancels a jump in progress.
  const onInput = (): void => stopTween()

  measure()
  paint()
  const resize = new ResizeObserver(() => {
    measure()
    schedule()
  })
  resize.observe(content)
  resize.observe(box)
  scrollTarget.addEventListener('scroll', onScroll, { passive: true })
  scrollTarget.addEventListener('wheel', onInput, { passive: true })
  scrollTarget.addEventListener('touchstart', onInput, { passive: true })
  rail.addEventListener('pointerdown', onDown)
  rail.addEventListener('pointermove', onMove)
  rail.addEventListener('pointerup', onUp)
  rail.addEventListener('pointercancel', onUp)
  rail.addEventListener('pointerleave', onLeave)

  return {
    jump,
    show,
    dispose: () => {
      cancelAnimationFrame(raf)
      stopTween()
      window.clearTimeout(flashTimer)
      resize.disconnect()
      scrollTarget.removeEventListener('scroll', onScroll)
      scrollTarget.removeEventListener('wheel', onInput)
      scrollTarget.removeEventListener('touchstart', onInput)
      rail.removeEventListener('pointerdown', onDown)
      rail.removeEventListener('pointermove', onMove)
      rail.removeEventListener('pointerup', onUp)
      rail.removeEventListener('pointercancel', onUp)
      rail.removeEventListener('pointerleave', onLeave)
    },
  }
}
