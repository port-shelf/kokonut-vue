import type { ScheduleSlot } from '.'

export const DEMO_SLOTS: ScheduleSlot[] = [
  {
    id: 'tue',
    weekday: 'Tue',
    month: 'Nov',
    day: 11,
    time: '10:00 – 10:30',
    at: [10, 10.5],
    you: [
      [8.5, 9.5],
      [13, 14.5],
    ],
    them: [
      [9, 10],
      [11, 12],
      [15, 16],
    ],
    note: 'Before her 11:00',
  },
  {
    id: 'wed',
    weekday: 'Wed',
    month: 'Nov',
    day: 12,
    time: '14:30 – 15:00',
    at: [14.5, 15],
    you: [
      [9, 11],
      [15.5, 17],
    ],
    them: [
      [10, 12.5],
      [13, 14.5],
    ],
  },
  {
    id: 'thu',
    weekday: 'Thu',
    month: 'Nov',
    day: 13,
    time: '16:00 – 16:30',
    at: [16, 16.5],
    you: [
      [10, 12],
      [14, 16],
    ],
    them: [
      [8.5, 9.5],
      [12, 15.5],
    ],
    note: 'End of day for both',
  },
]

export const DEMO_TEXT = {
  prompt: 'Find 30 minutes with Priya next week for the roadmap',
  message: 'You’re both free at these times. Pick one and I’ll send the invite.',
  confirmation: (slot: ScheduleSlot): string =>
    `Booked for ${slot.weekday} at ${slot.time.split(' ')[0]}. Priya has the invite with a video link, and I put the roadmap doc in the notes.`,
}
