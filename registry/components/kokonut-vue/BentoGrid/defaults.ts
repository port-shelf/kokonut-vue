import type { WidgetGridItem } from '.'
import { Activity, HardDrive, History, NotebookPen, TrendingUp, Users } from '@lucide/vue'
import { h } from 'vue'
import NotesWidget from './NotesWidget.vue'
import RevenueWidget from './RevenueWidget.vue'
import StorageWidget from './StorageWidget.vue'
import TimelineWidget from './TimelineWidget.vue'
import UptimeWidget from './UptimeWidget.vue'
import UsersWidget from './UsersWidget.vue'

const ICON = 'size-3.5'

export const DEMO_WIDGETS: WidgetGridItem[] = [
  {
    id: 'revenue',
    title: 'Revenue',
    icon: h(TrendingUp, { class: ICON }),
    defaultSpan: 2,
    render: size => h(RevenueWidget, { size }),
  },
  {
    id: 'users',
    title: 'Active users',
    icon: h(Users, { class: ICON }),
    defaultSpan: 4,
    render: size => h(UsersWidget, { size }),
  },
  {
    id: 'activity',
    title: 'Activity',
    icon: h(History, { class: ICON }),
    defaultSpan: 3,
    render: size => h(TimelineWidget, { size }),
  },
  {
    id: 'notes',
    title: 'Notes',
    icon: h(NotebookPen, { class: ICON }),
    defaultSpan: 3,
    render: size => h(NotesWidget, { size }),
  },
  {
    id: 'uptime',
    title: 'Uptime',
    icon: h(Activity, { class: ICON }),
    defaultSpan: 4,
    render: size => h(UptimeWidget, { size }),
  },
  {
    id: 'storage',
    title: 'Storage',
    icon: h(HardDrive, { class: ICON }),
    defaultSpan: 2,
    render: size => h(StorageWidget, { size }),
  },
]
