export { default as AiSend } from './AiSend.vue'
export type { AiSendProps } from './AiSend.vue'

export interface DraftEmail {
  from: string
  toName: string
  toEmail: string
  subject: string
  body: string
}
