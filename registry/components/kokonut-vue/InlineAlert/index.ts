export { default as InlineAlert } from './InlineAlert.vue'
export type { InlineAlertProps } from './InlineAlert.vue'

export interface AlertCheck {
  name: string
  /** Why it failed, shown under the name. */
  detail?: string
  ok: boolean
}
