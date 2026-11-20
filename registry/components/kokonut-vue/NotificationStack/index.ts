import type { Component } from 'vue'

export { default as NotificationStack } from './NotificationStack.vue'
export type { NotificationStackProps } from './NotificationStack.vue'

export interface StackNotification {
  id: string
  app: string
  title: string
  body: string
  time: string
  /** Icon component (e.g. from `@lucide/vue`) drawn inside the tile. Use the `icon` slot for anything richer. */
  icon?: Component
  /** Classes for the icon tile, e.g. its background and text colour. */
  iconClass?: string
}
