import type { SwipeTabItem } from './tabs'
import ActivityPanel from './ActivityPanel.vue'
import BillingPanel from './BillingPanel.vue'
import MembersPanel from './MembersPanel.vue'
import OverviewPanel from './OverviewPanel.vue'

export const DEFAULT_TABS: SwipeTabItem[] = [
  { id: 'overview', title: 'Overview', content: OverviewPanel },
  { id: 'activity', title: 'Activity', content: ActivityPanel },
  { id: 'members', title: 'Members', content: MembersPanel },
  { id: 'billing', title: 'Billing', content: BillingPanel },
]
