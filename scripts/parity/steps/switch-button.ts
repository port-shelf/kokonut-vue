import { defineStepOptions, defineSteps } from '../step.ts'
import { LIGHT_FOCUS_RING_500 } from '../upstream-css.ts'

// upstreamCss 里的聚焦环、图形颜色：a11y-adjustments.json 里记录的非文字对比度调整套到上游上，比较只看有意改动以外的部分。
export const options = defineStepOptions({
  upstreamCss: `
    ${LIGHT_FOCUS_RING_500}
  `,
})

// 点击会切换整个页面的主题（上游用 next-themes，我们用站点的主题状态，都是 <html> 上的 dark 类）。
// 切换时有 View Transitions 圆形展开和 WAAPI 变形，都不受假时钟控制，所以只比较静止后的状态：
// click 之后等真实时间让动画和过渡走完，再把假时钟往前推。
async function settle(page: import('playwright').Page): Promise<void> {
  await page.waitForTimeout(1200)
}

export default defineSteps([
  { name: 'rest' },
  { name: 'hover', run: ({ root, hover }) => hover(root.getByRole('button')), advance: 300 },
  { name: 'press', run: ({ root, down }) => down(root.getByRole('button')), advance: 300 },
  { name: 'release-away', run: async ({ page, up }) => {
    await page.mouse.move(5, 5)
    await up()
  }, advance: 300 },
  { name: 'keyboard-focus', run: async ({ root }) => {
    await root.getByRole('button').focus()
    await root.page().keyboard.press('Tab')
    await root.page().keyboard.press('Shift+Tab')
  }, advance: 300 },
  { name: 'toggle', run: async ({ page, root, click }) => {
    await click(root.getByRole('button'))
    await settle(page)
  }, advance: 300 },
  { name: 'toggle-hover', run: ({ root, hover }) => hover(root.getByRole('button')), advance: 300 },
  { name: 'toggle-back', run: async ({ page, root, click }) => {
    await click(root.getByRole('button'))
    await settle(page)
  }, advance: 300 },
  { name: 'keyboard-toggle', run: async ({ page, root, key }) => {
    await root.getByRole('button').focus()
    await key('Enter')
    await settle(page)
  }, advance: 300 },
])
