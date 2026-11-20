import { defineSteps } from '../step.ts'

// 一个“Open in v0”链接按钮。不点击（会打开新标签页），只比较悬停、按下和键盘聚焦的样式。
export default defineSteps([
  { name: 'rest' },
  { name: 'hover', run: ({ root, hover }) => hover(root.getByRole('link')), advance: 300 },
  { name: 'press', run: ({ root, down }) => down(root.getByRole('link')), advance: 300 },
  { name: 'release-away', run: async ({ page, up }) => {
    await page.mouse.move(5, 5)
    await up()
  }, advance: 300 },
  { name: 'keyboard-focus', run: async ({ root }) => {
    await root.getByRole('link').focus()
    await root.page().keyboard.press('Tab')
    await root.page().keyboard.press('Shift+Tab')
  }, advance: 300 },
])
