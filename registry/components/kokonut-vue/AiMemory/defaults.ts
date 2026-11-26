import type { MemoryChange, MemoryItem } from '.'

export const DEMO_GREETING = 'Hi Samantha. What\'s new? Tell me anything and I\'ll keep what matters.'

export const GROUPS = ['About you', 'Food', 'Work']

export const DEMO_MEMORIES: MemoryItem[] = [
  { id: 'name', text: 'Goes by Samantha', group: 'About you', saved: 'Aug 3' },
  { id: 'city', text: 'Lives in Berlin', group: 'About you', saved: 'Aug 3' },
  { id: 'diet', text: 'Is pescatarian', group: 'Food', saved: 'Sep 12' },
  {
    id: 'spice',
    text: 'Likes food very spicy',
    group: 'Food',
    saved: 'Sep 12',
  },
  {
    id: 'job',
    text: 'Product designer at Fieldwork',
    group: 'Work',
    saved: 'Jul 28',
  },
  {
    id: 'tone',
    text: 'Wants short, direct answers',
    group: 'Work',
    saved: 'Jul 28',
  },
]

export const DEMO_REPLIES: Record<string, MemoryChange> = {
  'I just moved to Lisbon': {
    reply:
      'Congrats on the move! I\'ll plan around Lisbon from now on, so weather, events and dinner ideas will be local.',
    memory: {
      text: 'Lives in Lisbon, moved Oct 2026',
      group: 'About you',
      replaces: 'city',
    },
  },
  'I\'m vegetarian now': {
    reply:
      'Noted. Recipes and restaurant picks will be vegetarian from here on, still spicy.',
    memory: { text: 'Is vegetarian', group: 'Food', replaces: 'diet' },
  },
  'Please call me Sam': {
    reply: 'Sure thing, Sam.',
    memory: { text: 'Goes by Sam', group: 'About you', replaces: 'name' },
  },
  'I started at Linear as a design engineer': {
    reply:
      'Big news, congrats! I\'ll keep that in mind when you ask about design systems or code.',
    memory: {
      text: 'Design engineer at Linear',
      group: 'Work',
      replaces: 'job',
    },
  },
  'My daughter Ava starts school next year': {
    reply:
      'Exciting! I\'ll remember that when you ask about schools or planning next year.',
    memory: {
      text: 'Has a daughter, Ava, starting school next year',
      group: 'About you',
    },
  },
}

export const DEMO_SUGGESTIONS = Object.keys(DEMO_REPLIES)
