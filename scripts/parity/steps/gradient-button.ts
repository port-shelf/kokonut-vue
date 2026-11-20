import { defineSteps } from '../step.ts'

// 三个按钮：绿色（label）、橙色、紫色（默认插槽）。比较悬停光泽、按下缩放和键盘聚焦环。
export default defineSteps([
  { name: 'rest' },
  { name: 'hover', run: ({ root, hover }) => hover(root.getByRole('button').nth(0)), advance: 400 },
  { name: 'press', run: ({ root, down }) => down(root.getByRole('button').nth(1)), advance: 300 },
  { name: 'release', run: ({ up }) => up(), advance: 400 },
  { name: 'hover-purple', run: ({ root, hover }) => hover(root.getByRole('button').nth(2)), advance: 400 },
  { name: 'keyboard-focus', run: async ({ page }) => {
    await page.mouse.move(5, 5)
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
  }, advance: 400 },
])
