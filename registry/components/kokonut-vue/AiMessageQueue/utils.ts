import type { AgentResponse, AgentUpdate } from '.'
import { DEMO } from './defaults'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const APPLE = /Mac|iPhone|iPad/

export function demoRespond(text: string): AgentResponse {
  return DEMO[text] ?? {
    steps: ['Reading the thread', 'Making the change', 'Checking the result'],
    reply: 'Done, that\'s in. The tests still pass.',
  }
}

let counter = 0
export function uid(prefix: string): string {
  counter += 1
  return `${prefix}-${counter}`
}

export function isStream(
  value: AgentResponse | AsyncIterable<AgentUpdate>,
): value is AsyncIterable<AgentUpdate> {
  return Symbol.asyncIterator in value
}

export function reasonOf(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'The run failed. Try again.'
}
