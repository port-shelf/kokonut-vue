import { defineStepOptions, defineSteps } from '../step.ts'

// upstreamCss 里的聚焦环、图形颜色：a11y-adjustments.json 里记录的非文字对比度调整套到上游上，比较只看有意改动以外的部分。
export const options = defineStepOptions({
  upstreamCss: `
    html:not(.dark) .preview-surface .focus-visible\\:ring-current\\/40:focus-visible { --tw-ring-color: color-mix(in oklab, currentcolor 70%, transparent) !important; }
    html.dark .preview-surface .focus-visible\\:ring-current\\/40:focus-visible { --tw-ring-color: color-mix(in oklab, currentcolor 50%, transparent) !important; }
  `,
})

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
