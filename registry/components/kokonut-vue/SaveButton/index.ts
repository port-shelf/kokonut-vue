export { default as SaveButton } from './SaveButton.vue'
export type { SaveButtonProps } from './SaveButton.vue'

export interface SaveCollection {
  id: string
  name: string
  /** Items already in it, before this one. */
  count: number
  /** Tailwind background class for its swatch. */
  color: string
}
