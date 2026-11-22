export { default as StatusIsland } from './StatusIsland.vue'
export type { StatusIslandProps } from './StatusIsland.vue'
export { default as StatusIslandDemo } from './StatusIslandDemo.vue'
export type { StatusIslandDemoProps } from './StatusIslandDemo.vue'

export type IslandTaskStatus = 'running' | 'done' | 'error'

export interface IslandTask {
  id: string
  /** What is happening, e.g. "Uploading 12 photos". */
  label: string
  /** Optional second part, shown dimmed after the label. */
  detail?: string
  status: IslandTaskStatus
  /** 0 to 1 while running. Leave it out for work without a known length. */
  progress?: number
  /** A follow-up, like Undo, Open or Retry. */
  action?: { label: string, onClick: () => void }
}
