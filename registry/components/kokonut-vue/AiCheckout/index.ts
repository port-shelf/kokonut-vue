import type { Component, VNode } from 'vue'

export { default as AiCheckout } from './AiCheckout.vue'
export type { AiCheckoutProps } from './AiCheckout.vue'

export interface CheckoutItem {
  title: string
  subtitle: string
  /** Price of one, in cents. */
  unitPrice: number
  quantity: number
  /** Most you can order in one go. */
  maxQuantity?: number
  /** A component or vnode drawn instead of the stack of coffee bags. */
  icon?: Component | VNode
}

export interface CheckoutDetails {
  merchant: string
  item: CheckoutItem
  /** Tax rate, e.g. 0.08. */
  taxRate: number
  currency?: string
  /** Last four digits of the saved card. */
  cardLast4: string
  /** e.g. "Arrives in 2 days". */
  delivery: string
}
