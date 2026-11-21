/*
 * Momentum: drag, project, spring to a card, rubber-band at the ends.
 * Ported from Kokonut UI's carousel-cards (https://kokonutui.com/docs/cards/carousel-cards, MIT).
 */

const STIFFNESS = 170
const DAMPING = 26 // about 2·√170: critically damped, so no bounce at the card
const DECELERATION = 0.997 // UIScrollView's normal rate, per ms
const DRAG_THRESHOLD = 4

function rubber(overshoot: number, size: number): number {
  return Math.sign(overshoot) * (1 - 1 / ((Math.abs(overshoot) * 0.55) / size + 1)) * size
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

interface RailState {
  mode: 'idle' | 'pressing' | 'dragging' | 'spring'
  pointerId: number
  startX: number
  startPos: number
  pos: number
  vel: number
  target: number
  samples: { t: number, x: number }[]
  raf: number
  last: number
  suppressClick: boolean
  /** The press caught a moving rail, so letting go must settle it. */
  caught: boolean
}

function maxScroll(scroller: HTMLElement): number {
  return scroller.scrollWidth - scroller.clientWidth
}

function snapPoints(scroller: HTMLElement, track: HTMLUListElement): number[] {
  const max = maxScroll(scroller)
  return Array.from(track.children, (child) => {
    const card = child as HTMLElement
    const center = track.offsetLeft + card.offsetLeft + card.offsetWidth / 2
    return clamp(center - scroller.clientWidth / 2, 0, max)
  })
}

function nearestIndex(points: number[], pos: number): number {
  let best = 0
  for (let i = 1; i < points.length; i++) {
    if (Math.abs(points[i] - pos) < Math.abs(points[best] - pos))
      best = i
  }
  return best
}

// Release velocity in px/ms from the last 100ms of samples; a pause before
// letting go means no flick.
function releaseVelocity(samples: RailState['samples'], now: number): number {
  const first = samples[0]
  const last = samples.at(-1) ?? first
  const dt = last.t - first.t
  if (dt <= 0 || now - last.t > 60)
    return 0
  return -(last.x - first.x) / dt
}

export interface MomentumRail {
  goTo: (index: number) => void
  currentIndex: () => number
  /** Removes every listener and stops the loop. */
  dispose: () => void
}

export function createMomentumRail(scroller: HTMLElement, track: HTMLUListElement, onIndex: (index: number) => void): MomentumRail {
  const s: RailState = {
    mode: 'idle',
    pointerId: -1,
    startX: 0,
    startPos: 0,
    pos: 0,
    vel: 0,
    target: 0,
    samples: [],
    raf: 0,
    last: 0,
    suppressClick: false,
    caught: false,
  }

  // Write a virtual position: the in-range part scrolls natively, the rest
  // becomes a damped translate on the track (the rubber band).
  function apply(pos: number): void {
    const inRange = clamp(pos, 0, maxScroll(scroller))
    scroller.scrollLeft = inRange
    const over = pos - inRange
    track.style.transform = Math.abs(over) > 0.1
      ? `translate3d(${(-rubber(over, scroller.clientWidth)).toFixed(2)}px,0,0)`
      : ''
  }

  // Native scroll snap is off while JS owns the position.
  function setFree(free: boolean): void {
    scroller.dataset.free = String(free)
  }

  function step(now: number): void {
    const dt = Math.min((now - s.last) / 1000, 1 / 30)
    s.last = now
    // Semi-implicit Euler substeps keep the spring stable at any frame rate.
    const h = dt / 4
    for (let i = 0; i < 4; i++) {
      const accel = -STIFFNESS * (s.pos - s.target) - DAMPING * s.vel
      s.vel += accel * h
      s.pos += s.vel * h
    }
    if (Math.abs(s.pos - s.target) < 0.5 && Math.abs(s.vel) < 8) {
      s.pos = s.target
      s.vel = 0
      s.mode = 'idle'
      apply(s.target)
      setFree(false)
      return
    }
    apply(s.pos)
    s.raf = requestAnimationFrame(step)
  }

  function springTo(target: number, velocity: number): void {
    cancelAnimationFrame(s.raf)
    // A spring, drag or caught press carries its own virtual position,
    // overshoot included.
    if (s.mode === 'idle')
      s.pos = scroller.scrollLeft
    s.target = target
    s.vel = velocity
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      s.mode = 'idle'
      s.pos = target
      apply(target)
      setFree(false)
      return
    }
    s.mode = 'spring'
    setFree(true)
    s.last = performance.now()
    s.raf = requestAnimationFrame(step)
  }

  function goTo(index: number): void {
    const points = snapPoints(scroller, track)
    const i = clamp(index, 0, points.length - 1)
    springTo(points[i], s.mode === 'spring' ? s.vel : 0)
  }

  function currentIndex(): number {
    const pos = s.mode === 'spring' ? s.target : scroller.scrollLeft
    return nearestIndex(snapPoints(scroller, track), pos)
  }

  let scrollRaf = 0

  function onScroll(): void {
    cancelAnimationFrame(scrollRaf)
    scrollRaf = requestAnimationFrame(() => {
      onIndex(nearestIndex(snapPoints(scroller, track), scroller.scrollLeft))
    })
  }

  function suppressNextClick(): void {
    s.suppressClick = true
    setTimeout(() => {
      s.suppressClick = false
    }, 0)
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType !== 'mouse' || e.button !== 0)
      return
    if ((e.target as Element).closest('button:not([data-rail-link])'))
      return
    cancelAnimationFrame(s.raf)
    // Catching a moving rail keeps its virtual position, overshoot included.
    s.caught = s.mode === 'spring'
    s.pos = s.caught ? s.pos : scroller.scrollLeft
    s.mode = 'pressing'
    s.pointerId = e.pointerId
    s.startX = e.clientX
    s.startPos = s.pos
    s.samples = [{ t: e.timeStamp, x: e.clientX }]
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerId !== s.pointerId)
      return
    const dx = e.clientX - s.startX
    if (s.mode === 'pressing' && Math.abs(dx) > DRAG_THRESHOLD) {
      s.mode = 'dragging'
      scroller.setPointerCapture(e.pointerId)
      scroller.dataset.dragging = 'true'
      setFree(true)
    }
    if (s.mode !== 'dragging')
      return
    s.pos = s.startPos - dx
    apply(s.pos)
    s.samples.push({ t: e.timeStamp, x: e.clientX })
    while (s.samples.length > 2 && e.timeStamp - s.samples[0].t > 100)
      s.samples.shift()
  }

  function onRelease(e: PointerEvent): void {
    if (e.pointerId !== s.pointerId)
      return
    s.pointerId = -1
    if (s.mode !== 'dragging') {
      if (s.caught) {
        // A rail caught mid-flight (or mid-rubber-band) and let go
        // settles on the nearest card instead of freezing there. Like a
        // native list, the tap that stopped it does not open a card.
        suppressNextClick()
        const points = snapPoints(scroller, track)
        springTo(points[nearestIndex(points, s.pos)], 0)
        return
      }
      // A press that never became a drag hands back to native snapping.
      s.mode = 'idle'
      setFree(false)
      return
    }
    scroller.dataset.dragging = 'false'
    suppressNextClick()
    const v = releaseVelocity(s.samples, e.timeStamp)
    const projected = s.pos + (v * DECELERATION) / (1 - DECELERATION)
    const points = snapPoints(scroller, track)
    springTo(points[nearestIndex(points, projected)], v * 1000)
  }

  // A drag that ends over a card must not follow its link.
  function onClickCapture(e: MouseEvent): void {
    if (s.suppressClick) {
      e.preventDefault()
      e.stopPropagation()
      s.suppressClick = false
    }
  }

  // Wheel or touch takes over from a running spring.
  function onNativeInput(): void {
    if (s.mode !== 'spring')
      return
    cancelAnimationFrame(s.raf)
    s.mode = 'idle'
    apply(clamp(s.pos, 0, maxScroll(scroller)))
    setFree(false)
  }

  // Arrow keys step one card; Home and End jump to the ends.
  function onKeyDown(e: KeyboardEvent): void {
    if (e.target !== scroller)
      return
    const last = track.children.length - 1
    const index = nearestIndex(
      snapPoints(scroller, track),
      s.mode === 'spring' ? s.target : scroller.scrollLeft,
    )
    let next = -1
    switch (e.key) {
      case 'ArrowLeft':
        next = index - 1
        break
      case 'ArrowRight':
        next = index + 1
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = last
        break
      default:
        return
    }
    e.preventDefault()
    goTo(next)
  }

  scroller.addEventListener('keydown', onKeyDown)
  scroller.addEventListener('scroll', onScroll, { passive: true })
  scroller.addEventListener('pointerdown', onPointerDown)
  scroller.addEventListener('pointermove', onPointerMove)
  scroller.addEventListener('pointerup', onRelease)
  scroller.addEventListener('pointercancel', onRelease)
  scroller.addEventListener('lostpointercapture', onRelease)
  scroller.addEventListener('click', onClickCapture, true)
  scroller.addEventListener('wheel', onNativeInput, { passive: true })
  scroller.addEventListener('touchstart', onNativeInput, { passive: true })

  function dispose(): void {
    cancelAnimationFrame(scrollRaf)
    cancelAnimationFrame(s.raf)
    scroller.removeEventListener('keydown', onKeyDown)
    scroller.removeEventListener('scroll', onScroll)
    scroller.removeEventListener('pointerdown', onPointerDown)
    scroller.removeEventListener('pointermove', onPointerMove)
    scroller.removeEventListener('pointerup', onRelease)
    scroller.removeEventListener('pointercancel', onRelease)
    scroller.removeEventListener('lostpointercapture', onRelease)
    scroller.removeEventListener('click', onClickCapture, true)
    scroller.removeEventListener('wheel', onNativeInput)
    scroller.removeEventListener('touchstart', onNativeInput)
  }

  return { goTo, currentIndex, dispose }
}
