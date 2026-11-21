import type { PlannerPerson } from './planner'

export const DEFAULT_PEOPLE: PlannerPerson[] = [
  { id: 'you', name: 'You', city: 'Paris', timeZone: 'Europe/Paris' },
  {
    id: 'lucas',
    name: 'Lucas Moreau',
    city: 'New York',
    timeZone: 'America/New_York',
  },
  {
    id: 'maya',
    name: 'Maya Chen',
    city: 'San Francisco',
    timeZone: 'America/Los_Angeles',
  },
  {
    id: 'priya',
    name: 'Priya Nair',
    city: 'Bengaluru',
    timeZone: 'Asia/Kolkata',
  },
  { id: 'aiko', name: 'Aiko Tanaka', city: 'Tokyo', timeZone: 'Asia/Tokyo' },
]
