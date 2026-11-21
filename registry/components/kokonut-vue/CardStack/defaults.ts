import type { DeckCard } from '.'
import type { DeckArtName } from './DeckArt.vue'
import { h } from 'vue'
import DeckArt from './DeckArt.vue'

const art = (name: DeckArtName): DeckCard['art'] => () => h(DeckArt, { name })

export const DEFAULT_CARDS: DeckCard[] = [
  {
    id: 'low-sun',
    title: 'Low Sun',
    subtitle: 'Print 01 · Risograph',
    art: art('low-sun'),
    description:
      'The last ten minutes of light over open water, pulled in two passes on warm cream stock.',
    specs: [
      { label: 'Size', value: 'A3' },
      { label: 'Paper', value: 'Cream 120g' },
      { label: 'Edition', value: 'of 50' },
    ],
    price: '$48',
  },
  {
    id: 'ridge-line',
    title: 'Ridge Line',
    subtitle: 'Print 02 · Screen print',
    art: art('ridge'),
    description:
      'Two ranges, one sun. Hand-pulled in three layers, with a slight misregister on purpose.',
    specs: [
      { label: 'Size', value: '50 × 70' },
      { label: 'Paper', value: 'Natural 300g' },
      { label: 'Edition', value: 'of 30' },
    ],
    price: '$72',
  },
  {
    id: 'tide-pools',
    title: 'Tide Pools',
    subtitle: 'Print 03 · Risograph',
    art: art('tide'),
    description:
      'Rings left by a single stone, printed as eight hairlines around one accent dot.',
    specs: [
      { label: 'Size', value: 'A3' },
      { label: 'Paper', value: 'White 120g' },
      { label: 'Edition', value: 'of 80' },
    ],
    price: '$40',
  },
  {
    id: 'night-market',
    title: 'Night Market',
    subtitle: 'Print 04 · Giclée',
    art: art('night'),
    description:
      'A block of windows after closing time. Three are still lit; the rest have gone home.',
    specs: [
      { label: 'Size', value: '40 × 50' },
      { label: 'Paper', value: 'Cotton 310g' },
      { label: 'Edition', value: 'Open' },
    ],
    price: '$56',
  },
  {
    id: 'salt-flats',
    title: 'Salt Flats',
    subtitle: 'Print 05 · Screen print',
    art: art('salt'),
    description:
      'One marker post and its shadow across a dry lake bed. Mostly empty, which is the point.',
    specs: [
      { label: 'Size', value: '50 × 70' },
      { label: 'Paper', value: 'Bright 300g' },
      { label: 'Edition', value: 'of 25' },
    ],
    price: '$64',
  },
]
