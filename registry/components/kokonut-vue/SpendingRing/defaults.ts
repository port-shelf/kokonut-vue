import type { SpendingCategory } from './spending'

export const DEFAULT_CATEGORIES: SpendingCategory[] = [
  {
    name: 'Housing',
    amount: 1250,
    change: 0,
    stroke: 'stroke-sky-500 dark:stroke-sky-400',
    dot: 'bg-sky-500 dark:bg-sky-400',
  },
  {
    name: 'Groceries',
    amount: 486.2,
    change: -6.1,
    stroke: 'stroke-emerald-500 dark:stroke-emerald-400',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
  },
  {
    name: 'Shopping',
    amount: 398.1,
    change: 22.4,
    stroke: 'stroke-rose-500 dark:stroke-rose-400',
    dot: 'bg-rose-500 dark:bg-rose-400',
  },
  {
    name: 'Dining out',
    amount: 312.75,
    change: 12.8,
    stroke: 'stroke-amber-400 dark:stroke-amber-300',
    dot: 'bg-amber-400 dark:bg-amber-300',
  },
  {
    name: 'Transport',
    amount: 214.4,
    change: -3.5,
    stroke: 'stroke-violet-500 dark:stroke-violet-400',
    dot: 'bg-violet-500 dark:bg-violet-400',
  },
  {
    name: 'Subscriptions',
    amount: 86.97,
    change: 0,
    stroke: 'stroke-zinc-400 dark:stroke-zinc-500',
    dot: 'bg-zinc-400 dark:bg-zinc-500',
  },
]
