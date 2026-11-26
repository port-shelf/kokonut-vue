import type { ConnectStatus } from '.'

export type Step
  = | 'running'
    | 'blocked'
    | 'authorizing'
    | 'connected'
    | 'resumed'
    | 'done'
    | 'failed'
    | 'skipped'

export type Link = 'idle' | 'waiting' | 'linked'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const EASE_DRAWER = [0.32, 0.72, 0, 1] as [number, number, number, number]

export const DEMO_TEXT = {
  prompt: 'Open a PR with the theme fix',
  target: 'kokonut/web',
  result: '#142',
  answer:
    'Opened #142, “Fix theme flash on load”, against main. CI is running now.',
  skipped:
    'No problem. The branch is pushed, so you can open the PR on GitHub whenever you like.',
}

export function demoConnect(): Promise<void> {
  return new Promise<void>(resolve => setTimeout(resolve, 1600))
}

export interface Shown {
  prompt?: string
  target?: string
  result?: string
  answer?: string
  skipped?: string
}

/** The text around the call: the demo's only when it's the demo. */
export function shownText(text: Shown, isDemo: boolean): Shown {
  if (!isDemo) {
    return text
  }
  return {
    prompt: text.prompt ?? DEMO_TEXT.prompt,
    target: text.target ?? DEMO_TEXT.target,
    result: text.result ?? DEMO_TEXT.result,
    answer: text.answer ?? DEMO_TEXT.answer,
    skipped: text.skipped ?? DEMO_TEXT.skipped,
  }
}

/** Where the card is when your app drives it. */
export function drivenStep(status: ConnectStatus, step: Step): Step {
  if (step === 'skipped') {
    return 'skipped'
  }
  if (status === 'needs-access') {
    return step
  }
  if (status === 'done') {
    return 'done'
  }
  if (status === 'error') {
    return 'failed'
  }
  // Running again after access was given, or before it was asked for.
  return step === 'connected' ? 'resumed' : 'running'
}

export function reasonOf(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Couldn’t connect. Try again.'
}

/** Steps that move on by themselves, and after how long. */
export const AUTO: Partial<Record<Step, [number, Step]>> = {
  running: [900, 'blocked'],
  connected: [1000, 'resumed'],
  resumed: [1200, 'done'],
}
