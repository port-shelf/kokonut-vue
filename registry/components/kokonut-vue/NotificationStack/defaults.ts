import type { StackNotification } from '.'
import { CalendarDays, CreditCard, Mail, MessageCircle } from '@lucide/vue'

export const DEFAULT_NOTIFICATIONS: StackNotification[] = [
  {
    id: 'n-1',
    app: 'Messages',
    title: 'Maya Chen',
    body: 'Pushed the fix. Can you take a look before standup?',
    time: 'now',
    icon: MessageCircle,
    iconClass: 'bg-emerald-500 text-white',
  },
  {
    id: 'n-2',
    app: 'Calendar',
    title: 'Design review in 10 min',
    body: 'Room 4B · Kokonut UI roadmap',
    time: '9:50',
    icon: CalendarDays,
    iconClass: 'bg-red-500 text-white',
  },
  {
    id: 'n-3',
    app: 'Mail',
    title: 'Invoice #2041 paid',
    body: 'Acme Inc. paid $1,280.00. The receipt is attached.',
    time: '9:12',
    icon: Mail,
    iconClass: 'bg-sky-500 text-white',
  },
  {
    id: 'n-4',
    app: 'Wallet',
    title: 'Card payment',
    body: '$4.50 at Blue Bottle Coffee',
    time: '8:31',
    icon: CreditCard,
    iconClass: 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900',
  },
]
