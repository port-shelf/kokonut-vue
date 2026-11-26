import type { ComputedRef, ShallowRef } from 'vue'
import type { AgentStep } from '.'
import { computed, onMounted, ref, shallowRef, watch } from 'vue'

export const DEMO_STEPS: Omit<AgentStep, 'status'>[] = [
  {
    id: 'search',
    label: 'Searching the web',
    detail: [
      'query: loading states in agent UIs',
      'visiting 5 websites',
      'reading emilkowal.ski/ui/great-animations',
      'reading developer.apple.com/design',
    ],
  },
  {
    id: 'read',
    label: 'Reading 4 sources',
    detail: [
      'extracting key passages',
      'dropping 1 duplicate source',
      'ranking by relevance',
    ],
  },
  {
    id: 'compare',
    label: 'Comparing approaches',
    detail: [
      'spinners vs. step lists',
      'progress you can verify',
      'checking motion preferences',
    ],
  },
  {
    id: 'write',
    label: 'Writing the summary',
    detail: ['drafting 3 sections'],
  },
]

const DEMO_TICK_MS = 750
const DEMO_REST_MS = 3200

interface DemoPosition {
  step: number
  line: number
}

function advanceDemo({ step, line }: DemoPosition): DemoPosition {
  if (step >= DEMO_STEPS.length) {
    return { step: 0, line: 0 }
  }
  const lineCount = DEMO_STEPS[step]?.detail?.length ?? 0
  return line < lineCount
    ? { step, line: line + 1 }
    : { step: step + 1, line: 0 }
}

/** Advances through DEMO_STEPS one log line per tick, pausing offscreen. */
export function useDemoRun(
  enabled: () => boolean,
  root: Readonly<ShallowRef<HTMLElement | null>>,
): ComputedRef<AgentStep[]> {
  const position = shallowRef<DemoPosition>({ step: 0, line: 0 })
  const isVisible = ref(true)
  // The effects start once the root exists, like useEffect after mount.
  const mounted = ref(false)
  onMounted(() => {
    mounted.value = true
  })

  watch([enabled, mounted], (_value, _old, onCleanup) => {
    const element = root.value
    if (!(enabled() && element)) {
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      isVisible.value = entry!.isIntersecting
    })
    observer.observe(element)
    onCleanup(() => observer.disconnect())
  }, { flush: 'post' })

  let current = position.value
  watch([enabled, isVisible, mounted], (_value, _old, onCleanup) => {
    if (!(enabled() && isVisible.value && mounted.value)) {
      return
    }
    let id: ReturnType<typeof setTimeout>
    const schedule = (): void => {
      const finished = current.step >= DEMO_STEPS.length
      id = setTimeout(
        () => {
          current = advanceDemo(current)
          position.value = current
          schedule()
        },
        finished ? DEMO_REST_MS : DEMO_TICK_MS,
      )
    }
    schedule()
    onCleanup(() => clearTimeout(id))
  }, { flush: 'post' })

  return computed(() => DEMO_STEPS.map((step, i): AgentStep => {
    if (i < position.value.step) {
      return { ...step, status: 'done' }
    }
    if (i === position.value.step) {
      return {
        ...step,
        status: 'running',
        detail: step.detail?.slice(0, position.value.line),
      }
    }
    return { ...step, status: 'pending' }
  }))
}
