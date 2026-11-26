import type { Ref, ShallowRef } from 'vue'
import type { AgentStep } from '.'
import { onMounted, ref, shallowRef, watch } from 'vue'

/**
 * Seconds since the run started. Freezes while nothing runs, and restarts
 * when a step runs again after the whole list was done.
 */
export function useElapsed(active: () => boolean, done: () => boolean): Ref<number> {
  const seconds = ref(0)
  let start: number | null = null
  let finished = false
  const mounted = ref(false)
  onMounted(() => {
    mounted.value = true
  })

  // Registered first, so it runs before the effect below, as in upstream.
  watch([done, mounted], () => {
    if (done() && mounted.value) {
      finished = true
    }
  }, { flush: 'post' })

  watch([active, mounted], (_value, _old, onCleanup) => {
    if (!(active() && mounted.value)) {
      return
    }
    if (finished) {
      finished = false
      start = null
    }
    const from = start ?? Date.now()
    start = from
    const tick = (): void => {
      seconds.value = Math.floor((Date.now() - from) / 1000)
    }
    tick()
    const id = setInterval(tick, 500)
    onCleanup(() => clearInterval(id))
  }, { flush: 'post' })

  return seconds
}

/**
 * Times each step from when it starts running to when it ends, so callers
 * only pass statuses. A step back to pending clears its time.
 */
export function useStepTimes(steps: () => AgentStep[]): ShallowRef<Record<string, number>> {
  const times = shallowRef<Record<string, number>>({})
  const starts: Record<string, number> = {}
  const mounted = ref(false)
  onMounted(() => {
    mounted.value = true
  })

  watch([steps, times, mounted], () => {
    if (!mounted.value) {
      return
    }
    const now = Date.now()
    const current = times.value
    const finished: Record<string, number> = {}
    let changed = false
    for (const step of steps()) {
      if (step.status === 'pending') {
        delete starts[step.id]
        changed ||= step.id in current
        continue
      }
      // Running again after it had ended: a new run, so time it afresh.
      if (step.status === 'running' && step.id in current) {
        starts[step.id] = now
        changed = true
      }
      starts[step.id] ??= now
      if (step.status === 'done' || step.status === 'error') {
        finished[step.id] = current[step.id] ?? now - starts[step.id]!
        changed ||= !(step.id in current)
      }
    }
    if (changed) {
      times.value = finished
    }
  }, { flush: 'post', deep: true })

  return times
}
