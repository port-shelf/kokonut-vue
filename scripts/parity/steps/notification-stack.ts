import { defineSteps } from '../step.ts'

export default defineSteps([
  { name: 'rest' },
  { name: 'hover-fan', run: ({ root, hover }) => hover(root.getByRole('list', { name: 'Notifications' })), advance: 100, check: 'info' },
  { name: 'hover-settled', advance: 900 },
  { name: 'leave', run: ({ page }) => page.mouse.move(900, 600), advance: 1000 },
  { name: 'show-all', run: ({ root, click }) => click(root.getByRole('button', { name: 'Show all' })), advance: 1000 },
  { name: 'show-less', run: ({ root, click }) => click(root.getByRole('button', { name: 'Show less' })), advance: 1000 },
  // 向右拖出一段后松手：不够远会弹回。
  { name: 'drag-short', run: ({ root, drag }) => drag(root.getByRole('list', { name: 'Notifications' }).locator('li').first(), 60, 0, { release: false }), advance: 100 },
  { name: 'drag-snap-back', run: ({ up }) => up(), advance: 100, check: 'info' },
  { name: 'drag-snapped', advance: 900 },
  // 快速甩出去：卡片被移除，后面的卡片补位。
  { name: 'swipe-away', run: ({ root, drag }) => drag(root.getByRole('list', { name: 'Notifications' }).locator('li').first(), 260, 0, { frames: 6, frameMs: 16 }), advance: 100, check: 'info' },
  { name: 'swiped', advance: 1200 },
  { name: 'dismiss', run: ({ root, click }) => click(root.getByRole('button', { name: /^Dismiss/ }).first()), advance: 1200 },
])
