export { default as AiAgentLanes } from './AiAgentLanes.vue'
export type { AiAgentLanesProps } from './AiAgentLanes.vue'

export type ToolKind = 'think' | 'search' | 'read' | 'write'

export interface AgentStep {
  tool: ToolKind
  label: string
  /** Seconds from the start of the run. */
  start: number
  /** Leave it out while the step is still running. */
  end?: number
  /** What came back, shown once the step is done. */
  result?: string
}

export interface AgentLane {
  id: string
  name: string
  steps: AgentStep[]
  /** One line the sub-agent hands back to the lead. */
  summary?: string
}
