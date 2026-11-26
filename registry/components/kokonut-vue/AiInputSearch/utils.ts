import type { Component, FunctionalComponent, VNode } from 'vue'
import type { SearchSource, SearchTool } from '.'
import { cloneVNode, h, isVNode } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DEMO_SOURCES } from './defaults'

export type Phase = 'idle' | 'working' | 'done' | 'stopped'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]
export const EASE_OUT_CSS = 'ease-[cubic-bezier(0.23,1,0.32,1)]'
export const STACK_MAX = 5

const WWW = /^www\./

export function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const id = setTimeout(resolve, ms)
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(id)
        reject(new DOMException('Stopped', 'AbortError'))
      },
      { once: true },
    )
  })
}

export async function demoRun(
  tool: SearchTool | null,
  signal: AbortSignal,
  onSource: (source: SearchSource) => void,
): Promise<void> {
  await wait(500, signal)
  if (!tool?.readsSources) {
    await wait(1600, signal)
    return
  }
  // Investigating reads more and faster than a quick browse.
  const deep = (tool.limit ?? 0) > 0
  for (const source of DEMO_SOURCES.slice(0, deep ? 12 : 5)) {
    await wait(deep ? 200 : 260, signal)
    onSource(source)
  }
  await wait(700, signal)
}

export function fileKey(file: File): string {
  return `${file.name}-${file.size}-${file.lastModified}`
}

export const seconds = (ms: number): string => `${(ms / 1000).toFixed(1)}s`

/** The domain without a leading "www.". */
export const siteName = (domain: string): string => domain.replace(WWW, '')

/** A steady hue per domain, so an unbranded site still gets its own colour. */
export function hueOf(domain: string): number {
  let hash = 0
  for (const char of domain)
    hash = (hash * 31 + char.charCodeAt(0)) % 360
  return hash
}

export function traceLabel(phase: Phase, tool: SearchTool | null, count: number): string {
  const noun = count === 1 ? 'source' : 'sources'
  if (phase === 'working') {
    if (count > 0)
      return 'Reading sources'
    return tool?.activity ?? 'Writing the answer'
  }
  if (phase === 'stopped')
    return count > 0 ? `Stopped after ${count} ${noun}` : 'Stopped'
  return count > 0 ? `Read ${count} ${noun}` : 'Done'
}

/**
 * Small white key that sits on the grey frame: the frame's own buttons
 * (Change, Sources) share it so the bands read as one piece.
 */
export const frameKey = cn(
  'flex h-6 shrink-0 items-center gap-1.5 rounded-md bg-white px-2 font-medium text-[11px] text-black shadow-[0_1px_1px_rgb(0_0_0/0.04)] outline-hidden ring-1 ring-black/[0.08]',
  'transition-[background-color,box-shadow] duration-150',
  EASE_OUT_CSS,
  'hover:bg-zinc-50 focus-visible:ring-2 focus-visible:ring-black/50',
  'dark:bg-zinc-800 dark:text-white dark:shadow-none dark:ring-white/10 dark:focus-visible:ring-white/50 dark:hover:bg-zinc-700',
)

export const ghostButton = cn(
  'flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-black/70 text-xs outline-hidden dark:text-white/70',
  'transition-[background-color,color] duration-150',
  EASE_OUT_CSS,
  'hover:bg-black/[0.04] hover:text-black dark:hover:bg-white/[0.06] dark:hover:text-white',
  'data-[state=open]:bg-black/[0.05] data-[state=open]:text-black dark:data-[state=open]:bg-white/[0.08] dark:data-[state=open]:text-white',
  'focus-visible:ring-2 focus-visible:ring-black/50 dark:focus-visible:ring-white/40',
)

export const menuPanel
  = 'origin-(--reka-dropdown-menu-content-transform-origin) rounded-xl border-black/10 p-1 shadow-[0_8px_24px_-8px_rgb(0_0_0/0.18)] dark:border-white/10 dark:bg-zinc-900'

/**
 * Renders a source's own icon. A vnode is cloned because the same source can
 * be on screen twice (in the stack and in the list).
 */
export const SourceIcon: FunctionalComponent<{ icon: Component | VNode }> = (props) => {
  const icon = props.icon
  return isVNode(icon) ? cloneVNode(icon) : h(icon as Component)
}
SourceIcon.props = ['icon']
