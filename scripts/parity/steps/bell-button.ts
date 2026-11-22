import { defineStepOptions, defineSteps } from '../step.ts'
import { LIGHT_FOCUS_RING_500 } from '../upstream-css.ts'

// upstreamCss 里的聚焦环、图形颜色：a11y-adjustments.json 里记录的非文字对比度调整套到上游上，比较只看有意改动以外的部分。
export const options = defineStepOptions({
  upstreamCss: `
    ${LIGHT_FOCUS_RING_500}
  `,
})

// 演示里有三个按钮：默认、compact（初始已订阅）、icon。物理模拟走 rAF，受假时钟控制。
// 鼠标移入会轻推铃铛（只对鼠标），摆动中途的帧用 info，静止后用 strict。
export default defineSteps([
  { name: 'rest' },
  { name: 'hover-default', run: ({ root, hover }) => hover(root.getByRole('button').first()), advance: 60, check: 'info' },
  { name: 'hover-default-settled', advance: 3000 },
  { name: 'subscribe-swing', run: ({ root, click }) => click(root.getByRole('button').first()), advance: 120, check: 'info' },
  { name: 'subscribe-ring', advance: 200, check: 'info' },
  { name: 'subscribed', advance: 3000 },
  { name: 'unsubscribe-swing', run: ({ root, click }) => click(root.getByRole('button').first()), advance: 100, check: 'info' },
  { name: 'unsubscribed', advance: 3000 },
  { name: 'compact-unsubscribe', run: ({ root, click }) => click(root.getByRole('button').nth(1)), advance: 3000 },
  { name: 'compact-resubscribe', run: ({ root, click }) => click(root.getByRole('button').nth(1)), advance: 3000 },
  { name: 'icon-subscribe', run: ({ root, click }) => click(root.getByRole('button').nth(2)), advance: 3000 },
  { name: 'icon-hover-subscribed', run: ({ root, hover }) => hover(root.getByRole('button').nth(2)), advance: 3000 },
  { name: 'keyboard-toggle', run: async ({ root, key }) => {
    await root.getByRole('button').first().focus()
    await key('Enter')
  }, advance: 3000 },
])
