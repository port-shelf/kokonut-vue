export { default as AiHandoff } from './AiHandoff.vue'
export type { AiHandoffProps } from './AiHandoff.vue'

export interface HandoffAgent {
  name: string
  initials: string
  /** Tailwind classes for the avatar's colours. */
  tone: string
}

/** Where the handoff is, from your support queue. */
export type HandoffStatus = 'waiting' | 'joined'
