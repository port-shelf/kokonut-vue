import type { CartItem } from './CartButton.vue'
import { Cherry, Croissant, Milk } from '@lucide/vue'

export const DEFAULT_ITEMS: CartItem[] = [
  {
    id: 'oat-milk',
    name: 'Oat milk',
    detail: '1 L · Barista',
    price: 3.2,
    icon: Milk,
    tint: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300',
    max: 6,
  },
  {
    id: 'croissant',
    name: 'Butter croissant',
    detail: 'Baked this morning',
    price: 2.6,
    icon: Croissant,
    tint: 'bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-300',
    max: 8,
  },
  {
    id: 'cherries',
    name: 'Cherries',
    detail: '500 g punnet',
    price: 5.8,
    icon: Cherry,
    tint: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300',
    max: 3,
  },
]
