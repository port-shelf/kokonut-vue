import type { Account, ProfileMenuItem } from './profile'
import { CreditCard, Settings, User } from '@lucide/vue'
import { h } from 'vue'

export const SAMPLE_ACCOUNTS: Account[] = [
  { id: 'personal', name: 'Maya Ortega', email: 'maya@ortega.me', plan: 'Pro' },
  {
    id: 'studio',
    name: 'Fieldwork Studio',
    email: 'team@fieldwork.studio',
    plan: 'Team',
  },
  {
    id: 'side',
    name: 'Night Shift',
    email: 'hello@nightshift.dev',
    plan: 'Free',
  },
]

export const SAMPLE_ITEMS: ProfileMenuItem[] = [
  { label: 'Profile', icon: h(User, { class: 'size-4' }) },
  { label: 'Settings', icon: h(Settings, { class: 'size-4' }), value: '⌘,' },
  { label: 'Billing', icon: h(CreditCard, { class: 'size-4' }) },
]
