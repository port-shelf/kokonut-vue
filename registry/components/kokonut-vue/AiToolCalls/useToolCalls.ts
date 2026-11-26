import type { ComputedRef, Ref } from 'vue'
import type { ToolCallItem } from '.'
import { computed, onMounted, ref, watch } from 'vue'
import { DEMO_DURATION, ended, failed, FOLD_DELAY } from './utils'

/** The calls as they stand: from props when they carry states, else played. */
export function useCalls(source: () => ToolCallItem[]): ComputedRef<ToolCallItem[]> {
  const current = ref(0)
  // The timers start once mounted, like useEffect after the first render.
  const mounted = ref(false)
  onMounted(() => {
    mounted.value = true
  })
  const playing = computed(() => source().every(call => call.state === undefined))

  watch([playing, current, source, mounted], (_value, _old, onCleanup) => {
    const list = source()
    if (!(mounted.value && playing.value) || current.value >= list.length) {
      return
    }
    const next = setTimeout(
      () => {
        current.value += 1
      },
      list[current.value]?.duration ?? DEMO_DURATION,
    )
    onCleanup(() => clearTimeout(next))
  }, { flush: 'post' })

  return computed(() => {
    const list = source()
    if (!playing.value) {
      return list
    }
    return list
      .slice(0, Math.min(current.value + 1, list.length))
      .map<ToolCallItem>((call, i) => ({
        ...call,
        state: i < current.value ? 'output-available' : 'input-available',
      }))
  })
}

/**
 * When each call started and ended, as this component saw it. Calls that
 * were already over when it mounted (an older message) have no times, so
 * their reply shows no duration rather than a wrong one.
 */
export function useTimings(calls: Readonly<Ref<ToolCallItem[]>>): { elapsed: (id: string) => number | undefined } {
  const times = new Map<string, { start?: number, end?: number }>()
  let isMounted = false
  const mounted = ref(false)
  const now = ref(0)
  const anyRunning = computed(() => calls.value.some(call => !ended(call.state)))

  // Sync, so a time is taken at the moment the state changes, not at the next render.
  watch(calls, (list) => {
    for (const call of list) {
      const entry = times.get(call.id)
      if (!entry) {
        const fresh = isMounted || !ended(call.state)
        times.set(call.id, fresh ? { start: performance.now() } : {})
      }
      else if (ended(call.state) && entry.start !== undefined && !entry.end) {
        entry.end = performance.now()
      }
    }
  }, { flush: 'sync', immediate: true, deep: true })

  onMounted(() => {
    isMounted = true
    mounted.value = true
  })

  watch([anyRunning, mounted], (_value, _old, onCleanup) => {
    if (!(mounted.value && anyRunning.value)) {
      return
    }
    const tick = setInterval(() => {
      now.value = performance.now()
    }, 100)
    onCleanup(() => clearInterval(tick))
  }, { flush: 'post' })

  function elapsed(id: string): number | undefined {
    const current = now.value
    const entry = times.get(id)
    if (entry?.start === undefined) {
      return undefined
    }
    return (entry.end ?? Math.max(current, entry.start)) - entry.start
  }

  return { elapsed }
}

/** What the header and the screen reader line say about the calls. */
export function useSummary(
  calls: Readonly<Ref<ToolCallItem[]>>,
  elapsed: (id: string) => number | undefined,
): {
  finished: ComputedRef<boolean>
  summary: ComputedRef<string>
  total: ComputedRef<number | undefined>
  active: ComputedRef<ToolCallItem | undefined>
} {
  const finished = computed(() => calls.value.length > 0 && calls.value.every(call => ended(call.state)))
  const summary = computed(() => {
    const failures = calls.value.filter(call => failed(call.state)).length
    const noun = calls.value.length === 1 ? 'tool' : 'tools'
    const failedNote = failures > 0 ? `, ${failures} failed` : ''
    return `Used ${calls.value.length} ${noun}${failedNote}`
  })
  const total = computed(() => {
    const durations = calls.value.map(call => elapsed(call.id))
    const timed = calls.value.length > 0 && durations.every(d => d !== undefined)
    return timed
      ? durations.reduce<number>((sum, d) => sum + (d ?? 0), 0)
      : undefined
  })
  const active = computed(() => calls.value.find(call => !ended(call.state)))
  return { finished, summary, total, active }
}

/**
 * Folds the list away a beat after the last call ends, then shows the
 * answer. A reply that was already done when it mounted starts folded.
 */
export function useFold(finished: Readonly<Ref<boolean>>): {
  doneAtMount: boolean
  open: Ref<boolean>
  answered: Ref<boolean>
} {
  const doneAtMount = finished.value
  const open = ref(!doneAtMount)
  const answered = ref(doneAtMount)
  const mounted = ref(false)
  onMounted(() => {
    mounted.value = true
  })

  watch([finished, answered, mounted], (_value, _old, onCleanup) => {
    if (!mounted.value) {
      return
    }
    if (!finished.value) {
      answered.value = false
      return
    }
    if (answered.value) {
      return
    }
    const fold = setTimeout(() => {
      open.value = false
      answered.value = true
    }, FOLD_DELAY)
    onCleanup(() => clearTimeout(fold))
  }, { flush: 'post' })

  return { doneAtMount, open, answered }
}
