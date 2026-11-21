export { default as LightboxGrid } from './LightboxGrid.vue'
export type { LightboxGridProps } from './LightboxGrid.vue'

export interface LightboxImage {
  src: string
  alt: string
  /** Natural size, used to fit the open view without waiting for a load. */
  width: number
  height: number
  caption?: string
}
