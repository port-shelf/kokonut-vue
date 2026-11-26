import type { ShallowRef } from 'vue'
import type { ToolCall } from '.'
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { OUTPUT_TICK_MS } from './utils'

export const DEMO_CALLS: Omit<ToolCall, 'state'>[] = [
  {
    id: 'test',
    tool: 'bash',
    title: 'Run a command',
    input: 'bun test --filter checkout',
    reason: 'Check the checkout tests before changing the form.',
    output: [
      'bun test v1.3.0',
      'checkout/cart.test.ts  ✓ 6 passed',
      'checkout/form.test.ts  ✗ 1 failed',
      '7 tests, 1 failure (412ms)',
    ],
  },
  {
    id: 'edit',
    tool: 'write_file',
    title: 'Edit a file',
    input: {
      path: 'app/checkout/form.tsx',
      changes: '+4 −2',
    },
    reason: 'Validate the postcode before submitting.',
    output: ['Wrote app/checkout/form.tsx (+4 −2)'],
  },
  {
    id: 'clean',
    tool: 'bash',
    title: 'Run a command',
    input: 'rm -rf .next && bun run build',
    reason: 'Clear the stale build cache, then rebuild.',
    destructive: true,
    output: [
      'removed .next',
      '▲ Next.js 16.2.10',
      'Creating an optimized production build',
      '✓ Compiled in 8.4s',
    ],
  },
]

function firstCall(): ToolCall[] {
  return DEMO_CALLS.slice(0, 1).map(call => ({
    ...call,
    state: 'approval-requested' as const,
    output: [],
  }))
}

/**
 * Plays DEMO_CALLS: each waits for a decision, then streams its output. Tools
 * the user always allows skip the question, unless the call is destructive.
 */
export function useDemoCalls(enabled: () => boolean): {
  calls: Readonly<ShallowRef<ToolCall[]>>
  respond: (id: string, approved: boolean, always: boolean) => void
  reset: () => void
} {
  const calls = shallowRef<ToolCall[]>(firstCall())
  const always = new Set<string>()
  // The short pause after a denial, so Replay or unmount can cancel it.
  let denyTimer: ReturnType<typeof setTimeout> | null = null
  function clearDenyTimer(): void {
    if (denyTimer) {
      clearTimeout(denyTimer)
      denyTimer = null
    }
  }
  onBeforeUnmount(clearDenyTimer)

  function update(id: string, patch: Partial<ToolCall>): void {
    calls.value = calls.value.map(call => (call.id === id ? { ...call, ...patch } : call))
  }

  function next(): void {
    const list = calls.value
    const source = DEMO_CALLS[list.length]
    if (!source) {
      return
    }
    const auto = always.has(source.tool) && !source.destructive
    calls.value = [
      ...list,
      {
        ...source,
        state: auto ? 'approval-responded' : 'approval-requested',
        output: [],
      },
    ]
  }

  // Streams the output of whichever call is running, then moves on.
  const running = computed(() => calls.value.find(call => call.state === 'approval-responded'))
  watch([enabled, running], ([isEnabled, call], _old, onCleanup) => {
    if (!(isEnabled && call)) {
      return
    }
    const lines = DEMO_CALLS.find(item => item.id === call.id)?.output
    const shown = call.output?.length ?? 0
    const id = setTimeout(() => {
      if (lines && shown < lines.length) {
        update(call.id, { output: lines.slice(0, shown + 1) })
        return
      }
      update(call.id, { state: 'output-available' })
      next()
    }, OUTPUT_TICK_MS)
    onCleanup(() => clearTimeout(id))
  }, { flush: 'post' })

  function respond(id: string, approved: boolean, isAlways: boolean): void {
    const call = DEMO_CALLS.find(item => item.id === id)
    if (isAlways && call) {
      always.add(call.tool)
    }
    update(id, { state: approved ? 'approval-responded' : 'output-denied' })
    if (!approved) {
      clearDenyTimer()
      denyTimer = setTimeout(next, 240)
    }
  }

  function reset(): void {
    clearDenyTimer()
    always.clear()
    calls.value = firstCall()
  }

  return { calls, respond, reset }
}
