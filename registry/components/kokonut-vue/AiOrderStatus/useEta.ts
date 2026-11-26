import type { MotionValue } from 'motion-v'
import type { ComputedRef } from 'vue'
import type { DeliveryOrder, OrderStatus } from '.'
import { animate, useMotionValue } from 'motion-v'
import { computed, onMounted, ref, watch } from 'vue'
import { EASE_OUT } from './utils'

/**
 * The ETA and the courier's place on the route. Live, both follow `order`;
 * in the demo the ETA counts down and the courier moves with it.
 */
export function useEta(
  order: () => DeliveryOrder,
  status: () => OrderStatus | undefined,
  minuteMs: () => number,
  reduce: () => boolean,
): { minutes: ComputedRef<number>, arrived: ComputedRef<boolean>, progress: MotionValue<number> } {
  const driven = computed(() => status() !== undefined)
  const counted = ref(order().minutes)
  const minutes = computed(() => (driven.value ? order().minutes : counted.value))
  const arrived = computed(() => (driven.value ? status() === 'delivered' : minutes.value <= 0))
  const progress = useMotionValue(order().progress)
  // The effects start once mounted, like useEffect after the first render.
  const mounted = ref(false)
  onMounted(() => {
    mounted.value = true
  })

  // Live: glides the courier to each new position you report.
  watch([driven, arrived, () => order().progress, reduce, mounted], (_value, _old, onCleanup) => {
    if (!driven.value || !mounted.value) {
      return
    }
    const controls = animate(progress, arrived.value ? 1 : order().progress, {
      duration: reduce() ? 0 : 0.8,
      ease: EASE_OUT,
    })
    onCleanup(() => controls.stop())
  }, { flush: 'post', immediate: true })

  // Demo: counts the ETA down, and moves the courier with it.
  watch([minutes, arrived, minuteMs, order, reduce, driven, mounted], (_value, _old, onCleanup) => {
    if (arrived.value || driven.value || !mounted.value) {
      return
    }
    const t = setTimeout(() => {
      const next = minutes.value - 1
      counted.value = next
      const current = order()
      const target = current.progress + (1 - current.progress) * (1 - next / current.minutes)
      animate(progress, target, {
        duration: reduce() ? 0 : minuteMs() / 1000,
        ease: 'linear',
      })
    }, minuteMs())
    onCleanup(() => clearTimeout(t))
  }, { flush: 'post', immediate: true })

  return { minutes, arrived, progress }
}
