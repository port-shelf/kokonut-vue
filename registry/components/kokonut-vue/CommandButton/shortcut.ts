export type Modifier = 'mod' | 'ctrl' | 'alt' | 'shift'

export interface ParsedShortcut {
  modifiers: Modifier[]
  key: string
}

export const APPLE_PLATFORM = /mac|iphone|ipad|ipod/i
const MODIFIERS = new Set<Modifier>(['mod', 'ctrl', 'alt', 'shift'])

export function parseShortcut(shortcut: string): ParsedShortcut {
  const parts = shortcut
    .toLowerCase()
    .split('+')
    .map(part => part.trim())
    .filter(Boolean)
  const modifiers = parts.filter((part): part is Modifier => MODIFIERS.has(part as Modifier))
  const key = parts.find(part => !MODIFIERS.has(part as Modifier)) ?? 'k'
  return { modifiers, key }
}

export const MAC_LABELS: Record<Modifier, string> = {
  mod: '⌘',
  ctrl: '⌃',
  alt: '⌥',
  shift: '⇧',
}
export const PC_LABELS: Record<Modifier, string> = {
  mod: 'Ctrl',
  ctrl: 'Ctrl',
  alt: 'Alt',
  shift: 'Shift',
}
// aria-keyshortcuts takes KeyboardEvent.key names: Meta, not Command.
export const ARIA_KEYS: Record<Modifier, [mac: string, pc: string]> = {
  mod: ['Meta', 'Control'],
  ctrl: ['Control', 'Control'],
  alt: ['Alt', 'Alt'],
  shift: ['Shift', 'Shift'],
}

export function ariaKey(key: string): string {
  if (key === 'enter') {
    return 'Enter'
  }
  if (key === 'space') {
    return 'Space'
  }
  return key.length === 1 ? key.toUpperCase() : key
}

export function keyLabel(key: string): string {
  if (key === 'enter') {
    return '↵'
  }
  if (key === 'space') {
    return 'Space'
  }
  return key.length === 1 ? key.toUpperCase() : key
}

// Matches by physical key too, since Option on a Mac changes `event.key`
// (Option+K types "˚").
export function isKey(event: KeyboardEvent, key: string): boolean {
  const pressed = event.key.toLowerCase()
  if (key === 'space') {
    return event.code === 'Space'
  }
  return (
    pressed === key
    || event.code === `Key${key.toUpperCase()}`
    || event.code === `Digit${key}`
  )
}

export function isModifierDown(modifier: Modifier, event: KeyboardEvent, isMac: boolean): boolean {
  switch (modifier) {
    case 'mod':
      return isMac ? event.metaKey : event.ctrlKey
    case 'ctrl':
      return event.ctrlKey
    case 'alt':
      return event.altKey
    case 'shift':
      return event.shiftKey
    default:
      return false
  }
}

export function matches(event: KeyboardEvent, { modifiers, key }: ParsedShortcut, isMac: boolean): boolean {
  if (!isKey(event, key)) {
    return false
  }
  const wanted = {
    meta: modifiers.includes('mod') && isMac,
    ctrl: modifiers.includes('ctrl') || (modifiers.includes('mod') && !isMac),
    alt: modifiers.includes('alt'),
    shift: modifiers.includes('shift'),
  }
  return (
    event.metaKey === wanted.meta
    && event.ctrlKey === wanted.ctrl
    && event.altKey === wanted.alt
    && event.shiftKey === wanted.shift
  )
}

export function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement
    && (target.isContentEditable
      || target.tagName === 'INPUT'
      || target.tagName === 'TEXTAREA'
      || target.tagName === 'SELECT')
}
