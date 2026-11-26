import type { AgentLane } from '.'

export const DEMO_TASK = 'Where should our 30-person team meet for a May offsite?'

export const DEMO_LANES: AgentLane[] = [
  {
    id: 'lead',
    name: 'Lead',
    steps: [
      {
        tool: 'think',
        label: 'Split the question',
        start: 0,
        end: 1.4,
        result: 'Three parts: getting there, where to meet, and the weather.',
      },
      {
        tool: 'write',
        label: 'Write the answer',
        start: 10.4,
        end: 13.6,
      },
    ],
  },
  {
    id: 'flights',
    name: 'Flights',
    summary: 'Lisbon and Valencia have the most direct routes',
    steps: [
      {
        tool: 'search',
        label: 'Direct flights from 11 offices',
        start: 1.6,
        end: 3.3,
        result: '142 routes across 6 cities',
      },
      {
        tool: 'read',
        label: 'airline route maps',
        start: 3.3,
        end: 5.5,
        result: 'Lisbon 10/11, Valencia 9/11, Porto 7/11',
      },
      {
        tool: 'think',
        label: 'Rank by direct routes',
        start: 5.5,
        end: 6.8,
      },
    ],
  },
  {
    id: 'venues',
    name: 'Venues',
    summary: '3 venues under €90 a head',
    steps: [
      {
        tool: 'search',
        label: 'Offsite venues for 30 people',
        start: 1.7,
        end: 2.9,
        result: '24 venues',
      },
      {
        tool: 'read',
        label: 'Lisbon venue pages',
        start: 2.9,
        end: 4.5,
        result: 'Palácio Chiado, LX Factory loft',
      },
      {
        tool: 'read',
        label: 'Valencia venue pages',
        start: 4.5,
        end: 6.2,
        result: 'Veles e Vents',
      },
      {
        tool: 'think',
        label: 'Compare price per head',
        start: 6.2,
        end: 9.6,
      },
    ],
  },
  {
    id: 'weather',
    name: 'Weather',
    summary: '18–21°C and little rain in May',
    steps: [
      {
        tool: 'search',
        label: 'Average May temperature',
        start: 1.8,
        end: 2.8,
        result: '6 cities',
      },
      {
        tool: 'read',
        label: 'climate tables',
        start: 2.8,
        end: 4.6,
        result: 'Lisbon 21°C, Valencia 22°C',
      },
      {
        tool: 'think',
        label: 'Check rainy days',
        start: 4.6,
        end: 5.4,
      },
    ],
  },
]

export const DEMO_ANSWER
  = 'Go with Lisbon. Ten of your eleven offices fly there direct, Palácio Chiado fits 30 people at €84 a head, and late May averages 21°C with little rain. Valencia is a close second if you want the beach.'
