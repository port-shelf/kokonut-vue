export { default as AiLoading } from './AiLoading.vue'
export type { AiLoadingProps } from './AiLoading.vue'

export type AgentStepStatus = 'pending' | 'running' | 'done' | 'error'

export interface AgentStep {
  id: string
  label: string
  status: AgentStepStatus
  /** Log lines for the step. The running step shows the latest ones. */
  detail?: string[]
}
