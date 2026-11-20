import type { OrderItem } from '.'

export const DEFAULT_ITEMS: OrderItem[] = [
  { id: 'overshirt', name: 'Linen overshirt', detail: 'Sand · M', price: 88 },
  {
    id: 'socks',
    name: 'Merino crew socks',
    detail: 'Charcoal · 2 pairs',
    price: 14,
    quantity: 2,
  },
  { id: 'tote', name: 'Canvas tote', detail: 'Natural', price: 32 },
]
