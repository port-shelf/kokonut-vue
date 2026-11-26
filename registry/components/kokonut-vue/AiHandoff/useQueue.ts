import type { ComputedRef, Ref } from 'vue'
import type { HandoffStatus } from '.'
import type { Status } from './utils'
import { computed, onMounted, ref, watch } from 'vue'
import { PICK_MS } from './utils'

/**
 * Where the handoff is. Live it follows `status` and `position`; the demo
 * moves up the line on `stepMs`. Either way the first agent is shown picking
 * it up for a moment before they join.
 */
export function useQueue(
  statusProp: () => HandoffStatus | undefined,
  position: () => number,
  stepMs: () => number,
): { status: Ref<Status>, line: ComputedRef<number> } {
  const driven = computed(() => statusProp() !== undefined)
  const status = ref<Status>('waiting')
  const counted = ref(position())
  const line = computed(() => (driven.value ? position() : counted.value))
  // The effects start once mounted, like useEffect after the first render.
  const mounted = ref(false)
  onMounted(() => {
    mounted.value = true
  })

  // Live: the queue says they've joined, so they're picked, then join.
  watch([statusProp, status, mounted], () => {
    if (mounted.value && statusProp() === 'joined' && status.value === 'waiting') {
      status.value = 'picking'
    }
  }, { flush: 'post', immediate: true })

  // Demo: moves up the line, then the first agent joins.
  watch([status, line, stepMs, driven, mounted], (_value, _old, onCleanup) => {
    if (!mounted.value || status.value !== 'waiting' || driven.value) {
      return
    }
    const t = setTimeout(() => {
      if (line.value > 1) {
        counted.value -= 1
      }
      else {
        status.value = 'picking'
      }
    }, stepMs())
    onCleanup(() => clearTimeout(t))
  }, { flush: 'post', immediate: true })

  // Holds on who picked it up, then they join.
  watch([status, mounted], (_value, _old, onCleanup) => {
    if (!mounted.value || status.value !== 'picking') {
      return
    }
    const t = setTimeout(() => {
      status.value = 'joined'
    }, PICK_MS)
    onCleanup(() => clearTimeout(t))
  }, { flush: 'post', immediate: true })

  return { status, line }
}
