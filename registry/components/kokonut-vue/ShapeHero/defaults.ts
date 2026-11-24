import type { Component, VNode } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'

export interface HeroShape {
  id: string
  /** Text or an icon inside the shape. Leave empty for a plain shape. */
  content?: Component | VNode | string
  /**
   * Size, color and rounding. Every shape is treated as a pill: as wide as
   * it renders, with fully round ends, so a square box becomes a circle.
   */
  className?: string
}

const PILL = 'h-14 px-7 font-medium text-lg tracking-tight'
const OUTLINE
  = 'border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
const SOLID = 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
const ACCENT = 'bg-orange-500 text-white'
// White text needs a darker orange than the plain dots (orange-500 gives 2.89:1).
const ACCENT_TEXT = 'bg-orange-700 text-white'

export const DEFAULT_SHAPES: HeroShape[] = [
  { id: 'pull-cord', content: 'Pull Cord', className: cn(PILL, SOLID) },
  { id: 'detent-dial', content: 'Detent Dial', className: cn(PILL, OUTLINE) },
  { id: 'dot-1', className: cn('size-16', ACCENT) },
  { id: 'wheel-picker', content: 'Wheel Picker', className: cn(PILL, OUTLINE) },
  { id: 'topo', content: 'Topo', className: cn(PILL, ACCENT_TEXT) },
  { id: 'split-flap', content: 'Split Flap', className: cn(PILL, OUTLINE) },
  { id: 'dot-2', className: cn('size-12', SOLID) },
  {
    id: 'notification-stack',
    content: 'Notification Stack',
    className: cn(PILL, OUTLINE),
  },
  { id: 'paper-fold', content: 'Paper Fold', className: cn(PILL, SOLID) },
  { id: 'dot-3', className: cn('size-20', OUTLINE) },
  { id: 'toss-board', content: 'Toss Board', className: cn(PILL, OUTLINE) },
  { id: 'react', content: 'React', className: cn(PILL, OUTLINE) },
  { id: 'motion', content: 'Motion', className: cn(PILL, SOLID) },
  { id: 'dot-4', className: cn('size-14', OUTLINE) },
  { id: 'tailwind', content: 'Tailwind CSS', className: cn(PILL, OUTLINE) },
  { id: 'shadcn', content: 'shadcn/ui', className: cn(PILL, OUTLINE) },
  { id: 'peel-sticker', content: 'Peel Sticker', className: cn(PILL, SOLID) },
  { id: 'dot-5', className: cn('size-12', ACCENT) },
  {
    id: 'background-paths',
    content: 'Background Paths',
    className: cn(PILL, OUTLINE),
  },
  { id: 'flow-field', content: 'Flow Field', className: cn(PILL, OUTLINE) },
  { id: 'dot-6', className: cn('size-16', SOLID) },
  { id: 'typescript', content: 'TypeScript', className: cn(PILL, OUTLINE) },
]
