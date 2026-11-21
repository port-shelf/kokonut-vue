import type { AnimationPlaybackControls, MotionValue } from 'motion-v'
import type { ComponentPublicInstance, Ref } from 'vue'
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion, useSpring } from 'motion-v'
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { DEG_PER_PX, DRAG_SPRING, MAX_FLICK_STEPS, TAP_SLOP } from './defaults'

/** Resolves a function-ref argument (element or component instance) to the element. */
export function toElement<T extends Element>(node: unknown): T | null {
  if (!node)
    return null
  if (node instanceof Element)
    return node as T
  return ((node as ComponentPublicInstance).$el as T | undefined) ?? null
}

export function useInView(target: Readonly<Ref<HTMLElement | null>>): Readonly<Ref<boolean>> {
  const active = ref(false)
  let stop: (() => void) | undefined
  onMounted(() => {
    const el = target.value
    if (!el)
      return
    let onScreen = false
    const update = (): void => {
      active.value = onScreen && !document.hidden
    }
    const io = new IntersectionObserver(([entry]) => {
      onScreen = Boolean(entry?.isIntersecting)
      update()
    })
    io.observe(el)
    document.addEventListener('visibilitychange', update)
    stop = () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  })
  onBeforeUnmount(() => stop?.())
  return active
}

export interface Look {
  x: MotionValue<number>
  y: MotionValue<number>
}

/** Eyes drift toward the pointer and blink now and then, only while visible. */
export function useLivingEyes(coin: () => HTMLElement | null, active: Readonly<Ref<boolean>>): { look: Look, blinkRef: (node: unknown) => void } {
  const reduceMotion = useReducedMotion()
  const x = useSpring(0, { stiffness: 180, damping: 18 })
  const y = useSpring(0, { stiffness: 180, damping: 18 })
  const blinkEl = shallowRef<SVGGElement | null>(null)

  watch([active, reduceMotion], ([isActive, reduced], _prev, onCleanup) => {
    if (!isActive || reduced)
      return
    const onMove = (e: PointerEvent): void => {
      const el = coin()
      if (!el)
        return
      const box = el.getBoundingClientRect()
      const dx = e.clientX - (box.left + box.width / 2)
      const dy = e.clientY - (box.top + box.height / 2)
      const dist = Math.hypot(dx, dy) || 1
      const reach = Math.min(1, dist / 220)
      x.set((dx / dist) * reach * 1.8)
      y.set((dy / dist) * reach * 1.3)
    }
    let timer = 0
    let open = 0
    const blink = (): void => {
      const g = blinkEl.value
      if (g) {
        g.style.transform = 'scaleY(0.1)'
        open = window.setTimeout(() => {
          g.style.transform = ''
        }, 120)
      }
      timer = window.setTimeout(blink, 2600 + Math.random() * 3400)
    }
    timer = window.setTimeout(blink, 1800)
    window.addEventListener('pointermove', onMove, { passive: true })
    onCleanup(() => {
      window.clearTimeout(timer)
      window.clearTimeout(open)
      if (blinkEl.value)
        blinkEl.value.style.transform = ''
      window.removeEventListener('pointermove', onMove)
    })
  }, { immediate: true, flush: 'post' })

  return {
    look: { x, y },
    blinkRef: (node: unknown) => {
      blinkEl.value = toElement<SVGGElement>(node)
    },
  }
}

export interface Spinner {
  angle: MotionValue<number>
  step: Readonly<Ref<number>>
  spinning: Readonly<Ref<boolean>>
  setSpinning: (value: boolean) => void
  spinTo: (steps: number, transition: { stiffness: number, damping: number, velocity: number }) => void
  jumpBy: (steps: number) => void
  stop: () => void
  land: () => void
}

export function useSpinner(onLand: (steps: number) => void): Spinner {
  const angle = useMotionValue(0)
  const step = ref(0)
  const spinning = ref(false)
  let controls: AnimationPlaybackControls | null = null
  let current = 0

  useMotionValueEvent(angle, 'change', (a: number) => {
    const s = Math.round(a / 180)
    if (s !== current) {
      current = s
      step.value = s
    }
  })

  function land(): void {
    controls = null
    const s = Math.round(angle.get() / 180)
    angle.jump(0)
    current = 0
    step.value = 0
    spinning.value = false
    if (s !== 0)
      onLand(s)
  }

  function stop(): void {
    controls?.stop()
    controls = null
  }

  function spinTo(steps: number, transition: { stiffness: number, damping: number, velocity: number }): void {
    stop()
    spinning.value = true
    controls = animate(angle, steps * 180, {
      type: 'spring',
      ...transition,
      restDelta: 0.5,
      restSpeed: 4,
      onComplete: land,
    })
  }

  function jumpBy(steps: number): void {
    stop()
    angle.jump(steps * 180)
    land()
  }

  return {
    angle,
    step,
    spinning,
    setSpinning: (value: boolean) => {
      spinning.value = value
    },
    spinTo,
    jumpBy,
    stop,
    land,
  }
}

interface DragState {
  id: number
  x: number
  start: number
  moved: boolean
  samples: { x: number, t: number }[]
}

function releaseTarget(d: DragState, current: number, x: number, t: number): { target: number, velocity: number } {
  const first = d.samples[0] ?? { x, t }
  const dt = Math.max(16, t - first.t) / 1000
  const velocity = ((x - first.x) / dt) * DEG_PER_PX
  const start = Math.round(d.start / 180)
  const projected = Math.round((current + velocity * 0.28) / 180)
  const target = Math.max(
    start - MAX_FLICK_STEPS,
    Math.min(start + MAX_FLICK_STEPS, projected),
  )
  return { target, velocity }
}

/** Drag the coin sideways to turn it; let go and it coasts with momentum. */
export function useDragSpin(spinner: Spinner, reduceMotion: Readonly<Ref<boolean | null>>): {
  onPointerdown: (e: PointerEvent) => void
  onPointermove: (e: PointerEvent) => void
  onPointerup: (e: PointerEvent) => void
  onPointercancel: (e: PointerEvent) => void
} {
  let drag: DragState | null = null

  const onPointerdown = (e: PointerEvent): void => {
    if (e.button !== 0)
      return
    spinner.stop()
    spinner.setSpinning(true)
    const target = e.currentTarget as HTMLElement
    target.setPointerCapture(e.pointerId)
    drag = {
      id: e.pointerId,
      x: e.clientX,
      start: spinner.angle.get(),
      moved: false,
      samples: [{ x: e.clientX, t: e.timeStamp }],
    }
  }

  const onPointermove = (e: PointerEvent): void => {
    const d = drag
    if (!d || d.id !== e.pointerId)
      return
    const dx = e.clientX - d.x
    if (Math.abs(dx) > TAP_SLOP)
      d.moved = true
    spinner.angle.set(d.start + dx * DEG_PER_PX)
    d.samples.push({ x: e.clientX, t: e.timeStamp })
    if (d.samples.length > 6)
      d.samples.shift()
  }

  const onPointerup = (e: PointerEvent): void => {
    const d = drag
    if (!d || d.id !== e.pointerId)
      return
    drag = null
    const current = spinner.angle.get()
    // A tap turns to the next face; a drag coasts on its release speed.
    const { target, velocity } = d.moved
      ? releaseTarget(d, current, e.clientX, e.timeStamp)
      : { target: Math.round(current / 180) + 1, velocity: 900 }
    if (reduceMotion.value)
      spinner.jumpBy(target)
    else
      spinner.spinTo(target, { ...DRAG_SPRING, velocity })
  }

  // The browser took the gesture (a vertical scroll that started on the
  // coin): settle on the nearest face instead of treating it as a tap.
  const onPointercancel = (e: PointerEvent): void => {
    const d = drag
    if (!d || d.id !== e.pointerId)
      return
    drag = null
    const target = Math.round(spinner.angle.get() / 180)
    if (reduceMotion.value)
      spinner.jumpBy(target)
    else
      spinner.spinTo(target, { ...DRAG_SPRING, velocity: 0 })
  }

  return { onPointerdown, onPointermove, onPointerup, onPointercancel }
}
