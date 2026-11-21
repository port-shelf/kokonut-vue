import type { VNodeChild } from 'vue'

export { default as BentoGrid, default as WidgetGrid } from './BentoGrid.vue'
export type { BentoGridProps, BentoGridProps as WidgetGridProps } from './BentoGrid.vue'
export { DEMO_WIDGETS } from './defaults'
export { sizeForSpan } from './layout'

export type WidgetSize = 's' | 'm' | 'l'

export interface WidgetGridItem {
  id: string
  title: string
  /** Shown before the title: a vnode such as `h(Users, { class: 'size-3.5' })`. */
  icon?: VNodeChild
  /** Renders the widget body for the size its column span maps to. */
  render: (size: WidgetSize) => VNodeChild
  /** Span used when no layout is given. Defaults to 2. */
  defaultSpan?: number
}

export interface WidgetLayoutItem {
  id: string
  /** Width in columns of the 6-column grid (2 to 6). */
  span: number
}
