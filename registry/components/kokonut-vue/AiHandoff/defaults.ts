import type { HandoffAgent } from '.'

export const DEMO_AGENTS: HandoffAgent[] = [
  {
    name: 'Nora',
    initials: 'N',
    tone: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200',
  },
  {
    name: 'Theo',
    initials: 'T',
    tone: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200',
  },
  {
    name: 'Ama',
    initials: 'A',
    tone: 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-200',
  },
]

export const DEMO_SHARED = [
  'Two charges of $24.00 on Nov 3',
  'Invoice INV-2291, card ending 4242',
  'You’d like one of them refunded',
]
