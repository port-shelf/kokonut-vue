import { defineSteps } from '../step.ts'

// 三个按钮：红色（按住 1200ms）、绿色（1200ms）、灰色（2000ms）。
export default defineSteps([
  { name: 'rest' },
  { name: 'press', run: ({ root, down }) => down(root.getByRole('button').nth(0)), advance: 500, check: 'info' },
  { name: 'holding-label', advance: 400 },
  { name: 'complete', advance: 700 },
  { name: 'release-after-complete', run: ({ up }) => up(), advance: 200 },
  { name: 'reset', advance: 2500 },
  // 绿色按钮按到一半松手：填充按进度退回。
  { name: 'early-press', run: ({ root, down }) => down(root.getByRole('button').nth(1)), advance: 600 },
  { name: 'early-release', run: ({ up }) => up(), advance: 100, check: 'info' },
  { name: 'drained', advance: 600 },
  { name: 'keyboard-hold', run: async ({ root, page }) => {
    await root.getByRole('button').nth(1).focus()
    await page.keyboard.down(' ')
  }, advance: 1500 },
  { name: 'keyboard-complete', run: ({ page }) => page.keyboard.up(' '), advance: 100 },
])
