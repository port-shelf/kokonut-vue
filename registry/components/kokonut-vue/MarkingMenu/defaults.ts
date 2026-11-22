import type { MarkingMenuItem } from './marking'
import { CalendarDays, Folder, House, Inbox, PenLine, Search, Settings, User } from '@lucide/vue'

export const DEFAULT_ITEMS: MarkingMenuItem[] = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'inbox', label: 'Inbox', icon: Inbox },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'files', label: 'Files', icon: Folder },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'compose', label: 'Compose', icon: PenLine },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: Settings },
]
