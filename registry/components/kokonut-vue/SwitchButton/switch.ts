export type Theme = 'light' | 'dark'
export type SwitchButtonSize = 'sm' | 'default' | 'lg'

export const SIZES: Record<SwitchButtonSize, { button: string, square: string, icon: number }> = {
  sm: { button: 'h-8 gap-1.5 px-2.5 text-[13px]', square: 'w-8', icon: 14 },
  default: { button: 'h-9 gap-2 px-3 text-sm', square: 'w-9', icon: 16 },
  lg: { button: 'h-10 gap-2 px-3.5 text-[15px]', square: 'w-10', icon: 18 },
}

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)'
const EASE_REVEAL = 'cubic-bezier(0.4, 0, 0.2, 1)'
const REVEAL_ATTR = 'data-theme-reveal'
const REVEAL_STYLE_ID = 'kokonut-theme-reveal'
const REVEAL_CSS = `html[${REVEAL_ATTR}]::view-transition-old(root),html[${REVEAL_ATTR}]::view-transition-new(root){animation:none;mix-blend-mode:normal}`

const RAY_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315]
export const RAYS = RAY_ANGLES.map((deg) => {
  const rad = (deg * Math.PI) / 180
  const at = (r: number): { x: number, y: number } => ({
    x: Number((12 + r * Math.cos(rad)).toFixed(2)),
    y: Number((12 + r * Math.sin(rad)).toFixed(2)),
  })
  return { deg, from: at(7.5), to: at(10) }
})

// Each part's light look is its base class and its dark look a `dark:` class,
// so the server render (theme unknown) matches the client. Clicking animates
// from the old computed values to the new ones with WAAPI, which keeps
// working when a provider disables CSS transitions while it swaps themes.
const ANIMATED_PROPS = ['opacity', 'scale', 'translate', 'filter'] as const

export type Snapshot = Map<Element, Keyframe>

export function snapshot(elements: Element[]): Snapshot {
  const map: Snapshot = new Map()
  for (const el of elements) {
    const style = getComputedStyle(el)
    const frame: Keyframe = { offset: 0 }
    for (const prop of ANIMATED_PROPS)
      frame[prop] = style.getPropertyValue(prop)
    map.set(el, frame)
    for (const animation of el.getAnimations())
      animation.cancel()
  }
  return map
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function ensureRevealStyle(): void {
  if (document.getElementById(REVEAL_STYLE_ID))
    return
  const style = document.createElement('style')
  style.id = REVEAL_STYLE_ID
  style.textContent = REVEAL_CSS
  document.head.appendChild(style)
}

function timing(el: Element, toDark: boolean): KeyframeAnimationOptions {
  const { part, index = '0' } = (el as HTMLElement | SVGElement).dataset
  const i = Number(index)
  switch (part) {
    case 'ray':
      // Rays retract one after another; on the way back they wait for the
      // bite to clear first.
      return { delay: toDark ? i * 18 : 140 + i * 22, duration: 260, easing: EASE_OUT }
    case 'bite':
      return { delay: toDark ? 60 : 0, duration: 380, easing: EASE_IN_OUT }
    case 'disc':
      return { delay: toDark ? 40 : 0, duration: 380, easing: EASE_OUT }
    default:
      return { duration: 240, easing: EASE_OUT }
  }
}

export function morph(from: Snapshot, toDark: boolean): void {
  if (prefersReducedMotion())
    return
  for (const [el, frame] of from)
    el.animate([frame, {}], { ...timing(el, toDark), fill: 'backwards' })
}

let revealRunning = false

/**
 * Runs `apply` inside a View Transition that spreads the new theme from the
 * button as a circle. `apply` may return a promise (it resolves once the DOM
 * has updated). Without the API, or with reduced motion, it just runs.
 */
export function revealFrom(button: HTMLElement, apply: () => void | Promise<void>): void {
  const doc = document as Document & { activeViewTransition?: unknown }
  if (
    typeof doc.startViewTransition !== 'function'
    || prefersReducedMotion()
    || revealRunning
    || doc.activeViewTransition
  ) {
    apply()
    return
  }

  const rect = button.getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  const radius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  )
  const root = document.documentElement

  ensureRevealStyle()
  root.setAttribute(REVEAL_ATTR, '')
  revealRunning = true

  let transition: ReturnType<Document['startViewTransition']>
  try {
    transition = doc.startViewTransition(apply)
  }
  catch {
    root.removeAttribute(REVEAL_ATTR)
    revealRunning = false
    apply()
    return
  }

  transition.ready
    .then(() => {
      root.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${radius}px at ${x}px ${y}px)`,
          ],
        },
        { duration: 500, easing: EASE_REVEAL, pseudoElement: '::view-transition-new(root)' },
      )
    })
    .catch(() => {
      // Skipped or aborted (e.g. a page navigation started a transition).
    })

  transition.finished
    .catch(() => {
      // The theme is already applied by the time a transition can fail.
    })
    .finally(() => {
      root.removeAttribute(REVEAL_ATTR)
      revealRunning = false
    })
}
