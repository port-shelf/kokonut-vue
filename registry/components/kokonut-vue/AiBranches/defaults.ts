import type { BranchMessage } from '.'

export const DEMO_MESSAGES: BranchMessage[] = [
  {
    id: 'u1',
    role: 'user',
    text: 'Plan three days in Lisbon for early March.',
  },
  {
    id: 'a1',
    role: 'assistant',
    parent: 'u1',
    text: 'Day 1: Alfama, the castle at sunset, dinner in Mouraria.\nDay 2: Belém in the morning, then LX Factory.\nDay 3: the train to Sintra for Pena Palace and Quinta da Regaleira.',
  },
  {
    id: 'u2',
    role: 'user',
    parent: 'a1',
    text: 'Make day 3 less touristy.',
  },
  {
    id: 'a2',
    role: 'assistant',
    parent: 'u2',
    text: 'Skip Sintra. Take the train to Cascais, walk the coast path out to Guincho, and have grilled fish at a beach shack before heading back.',
  },
  {
    id: 'u2b',
    role: 'user',
    parent: 'a1',
    text: 'Give day 3 a food focus.',
  },
  {
    id: 'a2b',
    role: 'assistant',
    parent: 'u2b',
    text: 'Spend day 3 eating: custard tarts at Manteigaria, lunch at the Time Out Market, then a petiscos crawl through Bairro Alto.',
  },
  {
    id: 'u1b',
    role: 'user',
    text: 'Plan three days in Porto for early March.',
  },
  {
    id: 'a1b',
    role: 'assistant',
    parent: 'u1b',
    text: 'Day 1: Ribeira and a port lodge in Gaia.\nDay 2: Livraria Lello early, then the Serralves gardens.\nDay 3: a day on the Douro valley train.',
  },
]
