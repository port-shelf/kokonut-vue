export { default as AppleActivityCard } from './AppleActivityCard.vue'
export type { AppleActivityCardProps } from './AppleActivityCard.vue'

export interface ActivityData {
  label: string
  color: string
  colorEnd: string
  size: number
  /** Can go past `target`: the ring keeps going for another lap. */
  current: number
  target: number
  unit: string
}
