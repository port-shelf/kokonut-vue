import type { Ref } from 'vue'
import type { CodeRunStatus } from '.'
import { computed, onMounted, ref, watch } from 'vue'

export interface Playback {
  run: Ref<number>
  status: Ref<CodeRunStatus>
  current: Ref<number>
  ranUpTo: (i: number) => boolean
  printed: Ref<boolean>
  seconds: Ref<number>
  again: () => void
}

/** Plays the code line by line, as the demo and for code with no status. */
export function usePlayback(lines: () => string[], lineMs: () => number, active: () => boolean): Playback {
  /** Lines that actually run; blank ones are skipped. */
  const steps = computed(() => lines().flatMap((l, i) => (l.trim() ? [i] : [])))
  const run = ref(0)
  const step = ref(0)
  const finished = computed(() => step.value >= steps.value.length)
  // The timer starts once mounted, like useEffect after the first render.
  const mounted = ref(false)
  onMounted(() => {
    mounted.value = true
  })

  watch([step, finished, lineMs, run, active, mounted], (_value, _old, onCleanup) => {
    if (finished.value || !active() || !mounted.value) {
      return
    }
    const t = setTimeout(() => {
      step.value += 1
    }, lineMs())
    onCleanup(() => clearTimeout(t))
  }, { flush: 'post', immediate: true })

  /** stdout shows once the print line has run. */
  const printAt = computed(() => lines().findIndex(l => l.trimStart().startsWith('print')))
  const current = computed(() => finished.value ? -1 : steps.value[step.value])
  return {
    run,
    status: computed<CodeRunStatus>(() => finished.value ? 'done' : 'running'),
    current,
    ranUpTo: (i: number) => steps.value.includes(i) && steps.value.indexOf(i) < step.value,
    printed: computed(() => finished.value || (printAt.value >= 0 && current.value > printAt.value)),
    seconds: computed(() => (steps.value.length * lineMs()) / 1000),
    again: () => {
      step.value = 0
      run.value += 1
    },
  }
}
