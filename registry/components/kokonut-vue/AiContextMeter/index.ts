export { default as AiContextMeter } from './AiContextMeter.vue'
export type { AiContextMeterProps } from './AiContextMeter.vue'

export interface ContextSegment {
  id: string
  label: string
  tokens: number
  /** A Tailwind background class for the segment, such as `bg-sky-500`. */
  color?: string
}
