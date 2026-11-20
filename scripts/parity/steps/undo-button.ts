import { defineSteps } from '../step.ts'

// 倒计时 5 秒由 rAF 驱动，受假时钟控制。宽度动画和描边渐变走 motion 的 rAF，
// 动画中途的帧用 info，静止后用 strict。悬停会暂停倒计时，Ctrl+Z 撤销，倒计时走完后提交并在 2.4 秒后复位。
export default defineSteps([
  { name: 'rest' },
  { name: 'press', run: ({ root, click }) => click(root.getByRole('button')), advance: 100, check: 'info' },
  { name: 'pending-start', advance: 600 },
  { name: 'pending-hover-holds', run: ({ root, hover }) => hover(root.getByRole('button')), advance: 3000 },
  { name: 'pending-still-held', advance: 3000 },
  { name: 'undo-click', run: ({ root, click }) => click(root.getByRole('button')), advance: 100, check: 'info' },
  { name: 'undone', run: ({ page }) => page.mouse.move(5, 5), advance: 1000 },
  { name: 'press-again', run: ({ root, click }) => click(root.getByRole('button')), advance: 2600 },
  { name: 'pending-midway', run: ({ page }) => page.mouse.move(5, 5), advance: 1000 },
  { name: 'undo-keyboard', run: ({ key }) => key('Control+z'), advance: 1000 },
  { name: 'press-to-commit', run: ({ root, click }) => click(root.getByRole('button')), advance: 100, check: 'info' },
  { name: 'commit-near', run: ({ page }) => page.mouse.move(5, 5), advance: 4800 },
  { name: 'committed-done', advance: 600 },
  { name: 'done-click-ignored', run: ({ root, click }) => click(root.getByRole('button')), advance: 500 },
  { name: 'reset', run: ({ page }) => page.mouse.move(5, 5), advance: 2400 },
])
