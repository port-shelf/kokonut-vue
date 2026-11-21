import type { SlotDay } from './slot'
import { h } from './slot'

export const DEMO_DAYS: SlotDay[] = [
  {
    date: '2026-11-02',
    open: [h(9), h(17)],
    busy: [
      [h(9), h(10)],
      [h(12), h(13, 30)],
      [h(15), h(16)],
    ],
  },
  {
    date: '2026-11-03',
    open: [h(9), h(17)],
    busy: [
      [h(9), h(9, 30)],
      [h(10), h(10, 45)],
      [h(11, 30), h(12)],
      [h(13), h(14)],
      [h(16), h(17)],
    ],
  },
  {
    date: '2026-11-04',
    open: [h(9), h(13)],
    busy: [
      [h(9, 30), h(10)],
      [h(10, 30), h(11)],
      [h(11, 30), h(12)],
      [h(12, 30), h(13)],
    ],
  },
  {
    date: '2026-11-05',
    open: [h(10), h(17)],
    busy: [
      [h(11), h(12)],
      [h(14), h(14, 30)],
      [h(15, 30), h(17)],
    ],
  },
  {
    date: '2026-11-06',
    open: [h(9), h(15)],
    busy: [
      [h(9), h(11)],
      [h(12), h(12, 30)],
    ],
  },
]

export const DEFAULT_HOST = {
  name: 'Lena Ortiz',
  title: 'Product walkthrough',
  city: 'Lisbon',
  offset: 300,
}
