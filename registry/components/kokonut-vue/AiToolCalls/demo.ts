import type { ToolCallItem } from '.'

export const DEMO_PROMPT = 'Find me a quiet hotel in Alfama for Nov 14–16, under €200'

export const DEMO_CALLS: ToolCallItem[] = [
  {
    id: 'search',
    tool: 'web_search',
    running: 'Searching the web',
    done: 'Searched the web',
    detail: 'quiet hotels Alfama Lisbon',
    result: '8 results',
    duration: 1300,
  },
  {
    id: 'read',
    tool: 'read_page',
    running: 'Reading',
    done: 'Read',
    detail: 'memmo-alfama.com/rooms',
    result: '1 page',
    duration: 900,
  },
  {
    id: 'rooms',
    tool: 'check_availability',
    running: 'Checking rooms',
    done: 'Checked rooms',
    detail: 'Memmo Alfama · Nov 14–16',
    result: '€184 / night',
    duration: 1200,
  },
]

export const DEMO_ANSWER
  = 'Memmo Alfama has a terrace room free for Nov 14–16 at €184 a night. It sits on a pedestrian lane above the river, so it stays quiet after dark, and breakfast is included.'
