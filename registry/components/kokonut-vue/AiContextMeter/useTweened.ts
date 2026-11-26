import type { Ref } from 'vue'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

/** Eases a number toward its target, so counts roll instead of jumping. */
export function useTweened(target: () => number, duration = 450): Ref<number> {
  const value = ref(target())
  let from = target()
  let current = target()
  let frame = 0
  // The effect starts once mounted, like useEffect after the first render.
  const mounted = ref(false)
  onMounted(() => {
    mounted.value = true
  })

  watch([target, mounted], ([next, isMounted], _old, onCleanup) => {
    if (!isMounted) {
      return
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      current = next
      value.value = next
      return
    }
    from = current
    const start = performance.now()
    const step = (now: number): void => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - (1 - t) ** 3
      current = from + (next - from) * eased
      value.value = current
      if (t < 1) {
        frame = requestAnimationFrame(step)
      }
    }
    frame = requestAnimationFrame(step)
    onCleanup(() => cancelAnimationFrame(frame))
  }, { flush: 'post', immediate: true })

  onBeforeUnmount(() => cancelAnimationFrame(frame))
  return value
}
