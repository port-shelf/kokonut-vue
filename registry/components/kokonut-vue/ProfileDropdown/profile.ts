import type { Component, VNode } from 'vue'
import { Monitor, Moon, Sun } from '@lucide/vue'

export interface Account {
  id: string
  name: string
  email: string
  /** Shown in the avatar. Defaults to the first letters of `name`. */
  initials?: string
  /** Plain label shown in the menu header, such as "Pro". */
  plan?: string
}

export type AccountStatus = 'online' | 'away' | 'busy'
export type AccountTheme = 'light' | 'dark' | 'system'

export interface ProfileMenuItem {
  label: string
  /** An icon: a vnode, a component or a string, drawn as given. */
  icon?: Component | VNode | string | null
  /** Quiet text on the right, such as a plan name or a shortcut. */
  value?: string
  /** Renders the item as a link. Without it the item is a button. */
  href?: string
  /** Opens `href` in a new tab. */
  external?: boolean
  /** Called when the item is chosen. */
  onSelect?: () => void
}

export type Phase = 'closed' | 'open' | 'closing'
export type Page = 'main' | 'accounts'
export type Via = 'pointer' | 'keyboard'

export const STATUSES: {
  id: AccountStatus
  label: string
  name: string
  dot: string
}[] = [
  { id: 'online', label: 'Online', name: 'Online', dot: 'bg-emerald-500' },
  { id: 'away', label: 'Away', name: 'Away', dot: 'bg-amber-400' },
  { id: 'busy', label: 'DND', name: 'Do not disturb', dot: 'bg-red-500' },
]

export const THEMES = [
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'dark', label: 'Dark', Icon: Moon },
  { id: 'system', label: 'System', Icon: Monitor },
] as const

export const AVATAR_TONES = [
  'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900',
  'bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-100',
  'bg-zinc-100 text-zinc-600 ring-1 ring-zinc-200 ring-inset dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700',
]

const WHITESPACE = /\s+/
export const PANEL_W = 288
export const RADIUS = 16
export const SPRING = { type: 'spring', duration: 0.3, bounce: 0 } as const
export const INDICATOR_SPRING = {
  type: 'spring',
  duration: 0.25,
  bounce: 0,
} as const
export const INSTANT = { duration: 0 } as const
export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]
const NAV_KEYS = new Set([
  'ArrowDown',
  'ArrowUp',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
])

export const ITEM_CLASS
  = 'flex w-full cursor-default items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-sm text-zinc-700 outline-none transition-colors duration-100 focus:bg-zinc-100 focus:text-zinc-950 dark:text-zinc-300 dark:focus:bg-zinc-800 dark:focus:text-zinc-50'

export function isNavKey(key: string): boolean {
  return NAV_KEYS.has(key)
}

export function initialsOf(account: Account): string {
  if (account.initials) {
    return account.initials
  }
  return account.name
    .split(WHITESPACE)
    .slice(0, 2)
    .map(part => part[0] ?? '')
    .join('')
    .toUpperCase()
}

export function viaOf(event: MouseEvent): Via {
  // A click fired by Enter or Space carries no pointer detail.
  return event.detail === 0 ? 'keyboard' : 'pointer'
}

export function menuItems(root: HTMLElement | null): HTMLElement[] {
  if (!root) {
    return []
  }
  return Array.from(root.querySelectorAll<HTMLElement>('[data-menu-item]'))
}

function sideTarget(items: HTMLElement[], current: HTMLElement, step: number): HTMLElement | undefined {
  const row = items.filter(item => item.dataset.row === current.dataset.row)
  if (row.length < 2) {
    return undefined
  }
  const index = row.indexOf(current)
  return row[(index + step + row.length) % row.length]
}

function rowTarget(items: HTMLElement[], current: HTMLElement, step: number): HTMLElement | undefined {
  const rows = [...new Set(items.map(item => item.dataset.row))]
  const index = rows.indexOf(current.dataset.row)
  const next = rows[(index + step + rows.length) % rows.length]
  const candidates = items.filter(item => item.dataset.row === next)
  return (
    candidates.find(item => item.getAttribute('aria-checked') === 'true')
    ?? candidates[0]
  )
}

/** Where arrow keys move focus: rows go up and down, radios left and right. */
export function nextTarget(
  items: HTMLElement[],
  active: Element | null,
  key: string,
): HTMLElement | undefined {
  if (key === 'Home') {
    return items[0]
  }
  if (key === 'End') {
    return items.at(-1)
  }
  const current = items.find(item => item === active)
  if (!current) {
    return key === 'ArrowUp' ? items.at(-1) : items[0]
  }
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    return sideTarget(items, current, key === 'ArrowRight' ? 1 : -1)
  }
  return rowTarget(items, current, key === 'ArrowDown' ? 1 : -1)
}
