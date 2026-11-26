export { default as AiCodeRun } from './AiCodeRun.vue'
export type { AiCodeRunProps } from './AiCodeRun.vue'

export interface CodeRunBar {
  label: string
  value: number
}

/**
 * Where the run is: the model `writing` the code, the code `running`, then
 * `done` or `error`. Matches a code tool's part going from input-streaming
 * to input-available to output-available or output-error.
 */
export type CodeRunStatus = 'writing' | 'running' | 'done' | 'error'
