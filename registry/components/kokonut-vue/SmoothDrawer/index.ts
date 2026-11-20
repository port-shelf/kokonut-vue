export { default as SmoothDrawer } from './SmoothDrawer.vue'
export type { SmoothDrawerProps } from './SmoothDrawer.vue'

export interface OrderItem {
  id: string
  name: string
  /** Variant line, e.g. "Sand · M". */
  detail?: string
  /** Unit price. */
  price: number
  quantity?: number
}

export type DeliverySpeed = 'standard' | 'express'

export interface OrderSummary {
  delivery: DeliverySpeed
  subtotal: number
  shipping: number
  tax: number
  total: number
}
