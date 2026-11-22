import type { CommandItem } from './command'
import {
  Activity,
  BookOpen,
  Copy,
  FilePlus,
  FolderInput,
  History,
  Keyboard,
  Link2,
  SunMoon,
  UserPlus,
} from '@lucide/vue'
import { h } from 'vue'

const ICON = 'size-4'

export const SAMPLE_ITEMS: CommandItem[] = [
  {
    id: 'new-document',
    label: 'New document',
    icon: h(FilePlus, { class: ICON }),
    group: 'Actions',
    keywords: ['create', 'page', 'file'],
    shortcut: ['⌘', 'N'],
  },
  {
    id: 'duplicate',
    label: 'Duplicate page',
    icon: h(Copy, { class: ICON }),
    group: 'Actions',
    keywords: ['copy', 'clone'],
    shortcut: ['⌘', 'D'],
  },
  {
    id: 'move',
    label: 'Move to…',
    icon: h(FolderInput, { class: ICON }),
    group: 'Actions',
    keywords: ['folder', 'file'],
    placeholder: 'Move to which folder?',
    children: [
      {
        id: 'move-inbox',
        label: 'Inbox',
        icon: h(FolderInput, { class: ICON }),
      },
      {
        id: 'move-projects',
        label: 'Projects',
        icon: h(FolderInput, { class: ICON }),
      },
      {
        id: 'move-archive',
        label: 'Archive',
        icon: h(FolderInput, { class: ICON }),
      },
    ],
  },
  {
    id: 'theme',
    label: 'Change theme',
    icon: h(SunMoon, { class: ICON }),
    group: 'Actions',
    keywords: ['appearance', 'dark', 'light', 'mode'],
    placeholder: 'Choose a theme…',
    children: [
      { id: 'theme-light', label: 'Light', icon: h(SunMoon, { class: ICON }) },
      { id: 'theme-dark', label: 'Dark', icon: h(SunMoon, { class: ICON }) },
      {
        id: 'theme-system',
        label: 'Match system',
        icon: h(SunMoon, { class: ICON }),
      },
    ],
  },
  {
    id: 'invite',
    label: 'Invite member',
    icon: h(UserPlus, { class: ICON }),
    group: 'Actions',
    keywords: ['team', 'share', 'add'],
  },
  {
    id: 'copy-link',
    label: 'Copy link',
    icon: h(Link2, { class: ICON }),
    group: 'Actions',
    keywords: ['url', 'share'],
    shortcut: ['⌘', 'L'],
  },
  {
    id: 'docs',
    label: 'Documentation',
    icon: h(BookOpen, { class: ICON }),
    group: 'Links',
    keywords: ['help', 'guide'],
    href: '/docs',
  },
  {
    id: 'changelog',
    label: 'Changelog',
    icon: h(History, { class: ICON }),
    group: 'Links',
    keywords: ['release', 'updates', 'new'],
    href: '/changelog',
  },
  {
    id: 'status',
    label: 'Status page',
    icon: h(Activity, { class: ICON }),
    group: 'Links',
    keywords: ['uptime', 'incident'],
    href: '/status',
  },
  {
    id: 'shortcuts',
    label: 'Keyboard shortcuts',
    icon: h(Keyboard, { class: ICON }),
    group: 'Links',
    keywords: ['keys', 'hotkeys'],
    href: '/shortcuts',
  },
]
