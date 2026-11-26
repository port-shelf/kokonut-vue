import type { Ref } from 'vue'
import type { ContextSegment } from '.'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  AUTO_COMPACT_DELAY_MS,
  DEMO_BASE,
  DEMO_START_MESSAGES,
  DEMO_TICK_MS,
  SUMMARY_TOKENS,
} from './utils'

/**
 * Grows the demo conversation a turn at a time, pausing offscreen. At the
 * compact threshold it swaps the messages for a short summary, like an agent
 * compacting its context, and carries on.
 */
export function useDemoContext(
  enabled: () => boolean,
  limit: () => number,
  compactAt: () => number,
  rootRef: Ref<HTMLElement | null>,
): { segments: Ref<ContextSegment[]>, compact: () => void } {
  const messages = ref(DEMO_START_MESSAGES)
  const summary = ref(0)
  const visible = ref(true)
  let turn = 0
  // The effects start once mounted, like useEffect after the first render.
  const mounted = ref(false)
  onMounted(() => {
    mounted.value = true
  })

  let observer: IntersectionObserver | undefined
  watch([enabled, mounted], (_value, _old, onCleanup) => {
    const element = rootRef.value
    if (!(mounted.value && enabled() && element)) {
      return
    }
    observer = new IntersectionObserver(([entry]) => {
      visible.value = entry!.isIntersecting
    })
    observer.observe(element)
    onCleanup(() => observer?.disconnect())
  }, { flush: 'post', immediate: true })
  onBeforeUnmount(() => observer?.disconnect())

  const base = DEMO_BASE.reduce((sum, segment) => sum + segment.tokens, 0)
  const total = computed(() => base + summary.value + messages.value)
  const full = computed(() => total.value >= limit() * compactAt())

  watch([enabled, visible, full, mounted], (_value, _old, onCleanup) => {
    if (!mounted.value || !(enabled() && visible.value) || full.value) {
      return
    }
    const id = setInterval(() => {
      // Turns alternate between short replies and longer tool results.
      turn += 1
      const size = turn % 3 === 0 ? 9400 : 2600 + (turn % 4) * 900
      messages.value += size
    }, DEMO_TICK_MS)
    onCleanup(() => clearInterval(id))
  }, { flush: 'post', immediate: true })

  // Summary is always listed so it grows in from nothing when compacting.
  const segments = computed<ContextSegment[]>(() => [
    ...DEMO_BASE,
    { id: 'summary', label: 'Summary', tokens: summary.value },
    { id: 'messages', label: 'Messages', tokens: messages.value },
  ])

  function compact(): void {
    // The new summary replaces the old one along with the messages.
    summary.value = SUMMARY_TOKENS
    messages.value = 0
  }

  watch([enabled, visible, full, mounted], (_value, _old, onCleanup) => {
    if (!mounted.value || !(enabled() && visible.value && full.value)) {
      return
    }
    const id = setTimeout(compact, AUTO_COMPACT_DELAY_MS)
    onCleanup(() => clearTimeout(id))
  }, { flush: 'post', immediate: true })

  return { segments, compact }
}
