import { defineSteps } from '../step.ts'

// 单个链接按钮：悬停时文字上滑，键盘聚焦时同样上滑，按下缩放。
export default defineSteps([
  { name: 'rest' },
  { name: 'hover-mid', check: 'info', run: ({ root, hover }) => hover(root.getByRole('link')), advance: 100 },
  { name: 'hover', run: ({ root, hover }) => hover(root.getByRole('link')), advance: 500 },
  { name: 'press', run: ({ root, down }) => down(root.getByRole('link')), advance: 300 },
  // 在按钮外松开鼠标：不触发点击，否则链接会跳转到 /docs，两边页面不同。
  { name: 'release-outside', run: async ({ page, up }) => {
    await page.mouse.move(5, 5)
    await up()
  }, advance: 500 },
  { name: 'keyboard-focus', run: async ({ page }) => {
    await page.mouse.move(5, 5)
    await page.keyboard.press('Tab')
  }, advance: 500 },
])
