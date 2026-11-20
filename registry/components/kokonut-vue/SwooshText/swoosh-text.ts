export type SwooshTextElement = 'div' | 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'

// Spring for the light direction. Under-damped on purpose: a fast flick
// swings the extrusion past its target before it settles.
const LIGHT_STIFFNESS = 170
const LIGHT_DAMPING = 13
// How much of the pointer's velocity is carried into the spring.
const LIGHT_KICK = 9
const LIGHT_MAX_SPEED = 30
const LIGHT_MAX_LENGTH = 1.35
// Spring for each keycap, close to critical so letters sink without wobble.
const KEY_STIFFNESS = 420
const KEY_DAMPING = 34
// How far a fully pressed key sinks into its extrusion (fraction of depth).
const MAX_SINK = 0.72
// Falloff radius of the press wave, in multiples of the font size.
const PRESS_RADIUS = 0.75
// Rest: light from the top-left, extrusion toward the bottom-right (45°).
const REST = Math.SQRT1_2
const EPSILON = 0.0008
const WHITESPACE = /\s+/

export const REST_LIGHT: [number, number] = [REST, REST]

/** Splits into user-perceived characters, so emoji and accents stay whole. */
export function splitGraphemes(value: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    return Array.from(segmenter.segment(value), s => s.segment)
  }
  return Array.from(value)
}

export function splitWords(text: string): string[] {
  return text.split(WHITESPACE).filter(Boolean)
}

interface Key {
  x: number
  y: number
  p: number
  v: number
  // Layers deepest first, then the face (index 0) last.
  layers: HTMLSpanElement[]
  // Last value written, so unchanged keys are skipped.
  drawn: string
}

interface Sim {
  lx: number
  ly: number
  vx: number
  vy: number
  tx: number
  ty: number
  // Pointer in client coordinates, or null when it is away.
  px: number | null
  py: number | null
  pressed: number
  fontSize: number
  depth: number
  step: number
  keys: Key[]
}

function round(value: number): number {
  return Math.round(value * 10_000) / 10_000
}

function clamp(value: number, max: number): number {
  return Math.max(-max, Math.min(max, value))
}

function lightTarget(sim: Sim, rect: DOMRect): [number, number] {
  if (sim.px === null || sim.py === null) {
    return [REST, REST]
  }
  // The extrusion points away from the light (the pointer). Near the centre
  // the light is overhead, so the extrusion shortens instead of flipping.
  const dx = rect.left + rect.width / 2 - sim.px
  const dy = rect.top + rect.height / 2 - sim.py
  const reach = Math.max(Math.hypot(dx, dy), sim.fontSize * 0.9)
  return [dx / reach, dy / reach]
}

function stepLight(sim: Sim, dt: number): boolean {
  sim.vx += ((sim.tx - sim.lx) * LIGHT_STIFFNESS - sim.vx * LIGHT_DAMPING) * dt
  sim.vy += ((sim.ty - sim.ly) * LIGHT_STIFFNESS - sim.vy * LIGHT_DAMPING) * dt
  sim.lx += sim.vx * dt
  sim.ly += sim.vy * dt
  // Keep a wild flick from stretching the extrusion too far.
  const length = Math.hypot(sim.lx, sim.ly)
  if (length > LIGHT_MAX_LENGTH) {
    sim.lx = (sim.lx / length) * LIGHT_MAX_LENGTH
    sim.ly = (sim.ly / length) * LIGHT_MAX_LENGTH
  }
  const moving
    = Math.abs(sim.tx - sim.lx) > EPSILON
      || Math.abs(sim.ty - sim.ly) > EPSILON
      || Math.hypot(sim.vx, sim.vy) > EPSILON
  if (!moving) {
    sim.lx = sim.tx
    sim.ly = sim.ty
    sim.vx = 0
    sim.vy = 0
  }
  return moving
}

function keyTarget(sim: Sim, index: number, dx: number, dy: number): number {
  if (index === sim.pressed) {
    return 1
  }
  if (sim.px === null) {
    return 0
  }
  const distance = Math.hypot(dx, dy) / (sim.fontSize * PRESS_RADIUS)
  return distance > 2.5 ? 0 : Math.exp(-distance * distance)
}

function stepKeys(sim: Sim, dt: number, rect: DOMRect): boolean {
  let moving = false
  const x = (sim.px ?? 0) - rect.left
  const y = (sim.py ?? 0) - rect.top
  for (let i = 0; i < sim.keys.length; i++) {
    const key = sim.keys[i]!
    const target = keyTarget(sim, i, x - key.x, y - key.y) * MAX_SINK
    key.v += ((target - key.p) * KEY_STIFFNESS - key.v * KEY_DAMPING) * dt
    key.p += key.v * dt
    if (Math.abs(target - key.p) < EPSILON && Math.abs(key.v) < EPSILON) {
      key.p = target
      key.v = 0
    }
    else {
      moving = true
    }
  }
  return moving
}

// Layer `index` sits `index` steps deep. As the key sinks (p → 1) the
// column compresses toward the deepest layer, which never moves.
export function layerTransform(
  index: number,
  depth: number,
  step: number,
  light: [number, number],
  p: number,
): string {
  const offset = (index + (depth - index) * p) * step
  return `translate3d(${round(light[0] * offset)}em, ${round(light[1] * offset)}em, 0)`
}

// Writes transforms straight onto each layer. Changing a custom property on
// the root instead would restyle every descendant each frame (~10x slower).
function drawKeys(sim: Sim): void {
  const light: [number, number] = [round(sim.lx), round(sim.ly)]
  for (const key of sim.keys) {
    const p = round(Math.max(0, key.p))
    const signature = `${light[0]},${light[1]},${p}`
    if (signature === key.drawn) {
      continue
    }
    key.drawn = signature
    const count = key.layers.length
    for (let j = 0; j < count; j++) {
      key.layers[j]!.style.transform = layerTransform(count - 1 - j, sim.depth, sim.step, light, p)
    }
  }
}

export function layerColor(index: number, depth: number, accent?: string): string {
  if (index === depth && accent) {
    return accent
  }
  const t = Math.round(((index - 1) / Math.max(1, depth - 1)) * 100)
  return `color-mix(in oklab, var(--ex-far) ${t}%, var(--ex-near))`
}

function measureKeys(root: HTMLElement, sim: Sim): void {
  const rect = root.getBoundingClientRect()
  sim.fontSize = Number.parseFloat(getComputedStyle(root).fontSize) || 16
  const els = root.querySelectorAll<HTMLSpanElement>('[data-key]')
  sim.keys = Array.from(els, (el, i) => {
    const r = el.getBoundingClientRect()
    const previous = sim.keys[i]
    return {
      layers: Array.from(el.children) as HTMLSpanElement[],
      drawn: '',
      x: r.left - rect.left + r.width / 2,
      y: r.top - rect.top + r.height / 2,
      p: previous?.p ?? 0,
      v: previous?.v ?? 0,
    }
  })
}

function nearestKey(sim: Sim, x: number, y: number): number {
  let best = -1
  let bestDistance = sim.fontSize * 0.8
  for (let i = 0; i < sim.keys.length; i++) {
    const d = Math.hypot(sim.keys[i]!.x - x, sim.keys[i]!.y - y)
    if (d < bestDistance) {
      best = i
      bestDistance = d
    }
  }
  return best
}

function createSim(depth: number, step: number): Sim {
  return {
    lx: REST,
    ly: REST,
    vx: 0,
    vy: 0,
    tx: REST,
    ty: REST,
    px: null,
    py: null,
    pressed: -1,
    fontSize: 16,
    depth,
    step,
    keys: [],
  }
}

/**
 * Starts the light and keycap simulation on `root` and returns its cleanup.
 * Does nothing (and returns a no-op) for empty text or reduced motion.
 */
export function setupExtrusion(root: HTMLElement, text: string, depth: number, step: number): () => void {
  if (text === '') {
    return () => undefined
  }
  // Reduced motion keeps the fixed 45° extrusion from the first render.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return () => undefined
  }

  const sim = createSim(depth, step)
  let frame = 0
  let last = 0
  let visible = true
  let onScreen = true
  let disposed = false

  const tick = (now: number): void => {
    frame = 0
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60
    last = now
    const rect = root.getBoundingClientRect()
    const [tx, ty] = lightTarget(sim, rect)
    sim.tx = tx
    sim.ty = ty
    const lightMoving = stepLight(sim, dt)
    const keysMoving = stepKeys(sim, dt, rect)
    drawKeys(sim)
    // Sleep once everything has settled, or while offscreen.
    if ((lightMoving || keysMoving) && visible) {
      frame = requestAnimationFrame(tick)
    }
    else {
      last = 0
    }
  }

  const wake = (): void => {
    if (!frame && visible) {
      frame = requestAnimationFrame(tick)
    }
  }

  const onMove = (event: PointerEvent): void => {
    if (!visible) {
      return
    }
    const rect = root.getBoundingClientRect()
    const [ax, ay] = lightTarget(sim, rect)
    sim.px = event.clientX
    sim.py = event.clientY
    const [bx, by] = lightTarget(sim, rect)
    // Carry the pointer's velocity into the spring so a flick swings it.
    sim.vx = clamp(sim.vx + (bx - ax) * LIGHT_KICK, LIGHT_MAX_SPEED)
    sim.vy = clamp(sim.vy + (by - ay) * LIGHT_KICK, LIGHT_MAX_SPEED)
    wake()
  }

  const onLeave = (): void => {
    sim.px = null
    sim.py = null
    sim.pressed = -1
    wake()
  }

  const onDown = (event: PointerEvent): void => {
    const rect = root.getBoundingClientRect()
    sim.pressed = nearestKey(sim, event.clientX - rect.left, event.clientY - rect.top)
    sim.px = event.clientX
    sim.py = event.clientY
    wake()
  }

  const onUp = (event: PointerEvent): void => {
    sim.pressed = -1
    // Touch has no hover: once the finger lifts, the light goes home.
    if (event.pointerType !== 'mouse') {
      sim.px = null
      sim.py = null
    }
    wake()
  }

  const onVisibility = (): void => {
    visible = onScreen && !document.hidden
    wake()
  }

  const measure = (): void => {
    if (!disposed) {
      measureKeys(root, sim)
    }
  }
  measure()
  const resize = new ResizeObserver(measure)
  resize.observe(root)
  document.fonts?.ready.then(measure).catch(() => undefined)

  const intersection = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true
    visible = onScreen && !document.hidden
    wake()
  })
  intersection.observe(root)

  window.addEventListener('pointermove', onMove, { passive: true })
  document.documentElement.addEventListener('pointerleave', onLeave)
  root.addEventListener('pointerdown', onDown)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  document.addEventListener('visibilitychange', onVisibility)

  return () => {
    disposed = true
    cancelAnimationFrame(frame)
    resize.disconnect()
    intersection.disconnect()
    window.removeEventListener('pointermove', onMove)
    document.documentElement.removeEventListener('pointerleave', onLeave)
    root.removeEventListener('pointerdown', onDown)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}
