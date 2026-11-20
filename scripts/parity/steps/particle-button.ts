import { defineSteps } from '../step.ts'

// 两个按钮：Save changes 和 Publish（outline）。演示里每三次点击失败一次：
// 第 1 次（保存）成功，第 2 次（发布）成功，第 3 次（保存）报错。点击后 1100ms 结算。
export default defineSteps([
  { name: 'rest' },
  { name: 'save-click', run: ({ root, click }) => click(root.getByRole('button').nth(0)), advance: 120, check: 'info' },
  { name: 'save-pending', advance: 500 },
  { name: 'save-success-mid', advance: 650, check: 'info' },
  { name: 'save-success', advance: 600 },
  { name: 'save-reset', advance: 1800 },
  { name: 'publish-click', run: ({ root, click }) => click(root.getByRole('button').nth(1)), advance: 600 },
  { name: 'publish-success', advance: 1000 },
  { name: 'publish-reset', advance: 1800 },
  { name: 'save-error-click', run: ({ root, click }) => click(root.getByRole('button').nth(0)), advance: 1400, check: 'info' },
  { name: 'save-error', advance: 600 },
  { name: 'save-error-reset', advance: 3400 },
  // 键盘：聚焦后按 Enter 触发，pending 期间再点一次被忽略。
  { name: 'keyboard-enter', run: async ({ root, page }) => {
    await root.getByRole('button').nth(1).focus()
    await page.keyboard.press('Enter')
  }, advance: 500 },
  { name: 'keyboard-success', advance: 1000 },
])
