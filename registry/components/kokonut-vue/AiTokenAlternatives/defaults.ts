import type { AnswerPiece, TokenSlot } from '.'

export const DEMO_PROMPT = 'Sam wants to push the launch review. Can you draft a quick reply?'

export const DEMO_SLOTS: TokenSlot[] = [
  {
    id: 'greet',
    options: [
      { text: 'Sure', p: 0.58 },
      { text: 'Yes', p: 0.23 },
      { text: 'Good call', p: 0.12 },
    ],
  },
  {
    id: 'day',
    options: [
      { text: 'Thursday', p: 0.41 },
      { text: 'Friday', p: 0.34 },
      { text: 'next Monday', p: 0.17 },
    ],
  },
  {
    id: 'time',
    options: [
      { text: '2pm', p: 0.38 },
      { text: '10am', p: 0.31 },
      { text: 'after lunch', p: 0.22 },
    ],
  },
  {
    id: 'length',
    options: [
      { text: '30 minutes', p: 0.52 },
      { text: 'an hour', p: 0.29 },
      { text: '15 minutes', p: 0.13 },
    ],
  },
]

const dayReason: Record<string, string> = {
  'Friday': ' since the build lands Thursday night.',
  'next Monday': ', so we get the weekend to fix the last bugs.',
}

export function demoCompose(c: Record<string, string>): AnswerPiece[] {
  return [
    { slot: 'greet' },
    ', ',
    { slot: 'day' },
    ' works better for me',
    dayReason[c.day] ?? ', and it gives design a day to finish the flows.',
    ' Want to do ',
    { slot: 'time' },
    c.time === 'after lunch' ? ' when everyone is back' : '',
    '? Let\'s keep it to ',
    { slot: 'length' },
    c.length === '15 minutes'
      ? ' and only go through the blockers.'
      : ' and walk through the launch checklist together.',
  ]
}
