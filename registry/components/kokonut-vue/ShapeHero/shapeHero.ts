// The drop-in loop, observers and pointer handling for ShapeHero, ported from
// Kokonut UI's shape-hero. The physics lives in ./physics.
import type { Point, World } from './physics'
import { createBodies, hitTest, render, STEP, step } from './physics'

/**
 * Starts the hero: shapes are the `[data-shape]` elements inside `layer`.
 * Returns a function that stops it.
 */
export function createShapeHero(root: HTMLElement, layer: HTMLElement, fill: number): () => void {
  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches
  const elements = [...layer.querySelectorAll<HTMLElement>('[data-shape]')]
  const world: World = {
    bodies: [],
    width: layer.clientWidth,
    height: layer.clientHeight,
    drag: null,
    still: 0,
  }
  let raf = 0
  let last = 0
  let carry = 0
  let started = false
  let visible = false
  let cancelled = false

  const loop = (now: number): void => {
    raf = 0
    carry += Math.min((now - last) / 1000, 0.05)
    last = now
    let asleep = false
    while (carry >= STEP) {
      asleep = step(world)
      carry -= STEP
    }
    render(world.bodies)
    if (!asleep && visible) {
      raf = requestAnimationFrame(loop)
    }
  }
  const wake = (): void => {
    world.still = 0
    if (!raf && started && visible) {
      last = performance.now()
      raf = requestAnimationFrame(loop)
    }
  }
  const begin = (): void => {
    if (started || cancelled) {
      return
    }
    started = true
    world.bodies = createBodies(elements, world.width, world.height, fill)
    if (reduceMotion) {
      // Settle the pile up front and show it at rest.
      let steps = 0
      while (steps < 2400 && !step(world)) {
        steps++
      }
      render(world.bodies)
      return
    }
    render(world.bodies)
    wake()
  }

  // A tab coming back must not wake a background that's scrolled away.
  let onScreen = true
  const intersection = new IntersectionObserver(
    ([entry]) => {
      onScreen = entry.isIntersecting
      visible = onScreen && !document.hidden
      if (visible) {
        // Wait for fonts, so each shape is measured at its final width.
        document.fonts.ready.then(begin)
        wake()
      }
    },
    { threshold: 0.3 },
  )
  intersection.observe(root)
  const onVisibility = (): void => {
    visible = onScreen && !document.hidden
    wake()
  }
  document.addEventListener('visibilitychange', onVisibility)
  const resizeObserver = new ResizeObserver(() => {
    world.width = layer.clientWidth
    world.height = layer.clientHeight
    wake()
  })
  resizeObserver.observe(layer)

  const local = (event: PointerEvent): Point => {
    const rect = layer.getBoundingClientRect()
    return [event.clientX - rect.left, event.clientY - rect.top]
  }
  const onDown = (event: PointerEvent): void => {
    if (!started || world.drag || event.button !== 0) {
      return
    }
    const [x, y] = local(event)
    const body = hitTest(world.bodies, x, y)
    if (!body) {
      return
    }
    event.preventDefault()
    const dx = x - body.x
    const dy = y - body.y
    const cos = Math.cos(-body.a)
    const sin = Math.sin(-body.a)
    world.drag = {
      body,
      lx: dx * cos - dy * sin,
      ly: dx * sin + dy * cos,
      tx: x,
      ty: y,
      id: event.pointerId,
    }
    layer.setPointerCapture(event.pointerId)
    layer.dataset.dragging = ''
    wake()
  }
  const onMove = (event: PointerEvent): void => {
    if (world.drag?.id === event.pointerId) {
      [world.drag.tx, world.drag.ty] = local(event)
      wake()
    }
  }
  const onUp = (event: PointerEvent): void => {
    if (world.drag?.id === event.pointerId) {
      world.drag = null
      delete layer.dataset.dragging
      wake()
    }
  }
  layer.addEventListener('pointerdown', onDown)
  layer.addEventListener('pointermove', onMove)
  layer.addEventListener('pointerup', onUp)
  layer.addEventListener('pointercancel', onUp)

  return () => {
    cancelled = true
    cancelAnimationFrame(raf)
    intersection.disconnect()
    resizeObserver.disconnect()
    document.removeEventListener('visibilitychange', onVisibility)
    layer.removeEventListener('pointerdown', onDown)
    layer.removeEventListener('pointermove', onMove)
    layer.removeEventListener('pointerup', onUp)
    layer.removeEventListener('pointercancel', onUp)
  }
}
