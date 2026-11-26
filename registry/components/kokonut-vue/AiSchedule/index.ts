export { default as AiSchedule } from './AiSchedule.vue'
export type { AiScheduleProps } from './AiSchedule.vue'

/** A span of hours in the day, e.g. [9.5, 11] for 9:30 to 11:00. */
export type Span = [number, number]

export interface ScheduleSlot {
  id: string
  weekday: string
  month: string
  day: number
  /** As shown, e.g. "10:00 – 10:30". */
  time: string
  /** The slot itself, in hours. */
  at: Span
  /** Your busy blocks that day. */
  you: Span[]
  /** Their busy blocks that day. */
  them: Span[]
  note?: string
}

export interface SchedulePerson {
  name: string
  initials: string
}
