import type { CheckoutDetails } from '.'

/** The order the demo plays when no `checkout` is passed. */
export const DEMO: CheckoutDetails = {
  merchant: 'Northside Roasters',
  item: {
    title: 'Ethiopia Guji',
    subtitle: 'Whole bean, 250 g',
    unitPrice: 1900,
    quantity: 2,
    maxQuantity: 6,
  },
  taxRate: 0.08,
  cardLast4: '4242',
  delivery: 'Arrives in 2 days',
}
