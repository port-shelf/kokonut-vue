export { default as AiOrderStatus } from './AiOrderStatus.vue'
export type { AiOrderStatusProps } from './AiOrderStatus.vue'

export interface DeliveryOrder {
  merchant: string
  orderId: string
  courier: string
  vehicle: string
  /** Minutes left. Live, pass the latest ETA; the demo counts down from it. */
  minutes: number
  /** How far along the route the courier is, 0 to 1. */
  progress: number
  /** When it should arrive, as shown. */
  arriveAt: string
}

/** Where the order is, from your delivery provider. */
export type OrderStatus = 'on-the-way' | 'delivered'
