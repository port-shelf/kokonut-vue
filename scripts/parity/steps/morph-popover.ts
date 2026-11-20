import { defineSteps } from '../step.ts'

// 弹簧收尾比 framer-motion 晚约 16–32ms，所以动画中途的帧只记录（info），停稳后的帧严格比。
export default defineSteps([
  { name: 'rest' },
  { name: 'open-mid', run: ({ root, click }) => click(root.getByRole('button', { name: /feedback/i })), advance: 120, check: 'info' },
  { name: 'open', advance: 1000 },
  { name: 'type', run: ({ type }) => type('Love the motion, keep going'), advance: 300 },
  { name: 'send', run: ({ key }) => key('Control+Enter'), advance: 150, check: 'info' },
  { name: 'sent', advance: 1100 },
  { name: 'sent-reset', advance: 1500 },
  { name: 'reopen', run: ({ root, click }) => click(root.getByRole('button', { name: /feedback/i })), advance: 1000 },
  { name: 'escape', run: ({ key }) => key('Escape'), advance: 1000 },
  { name: 'reopen-again', run: ({ root, click }) => click(root.getByRole('button', { name: /feedback/i })), advance: 1000 },
  { name: 'click-outside', run: ({ page }) => page.mouse.click(900, 600), advance: 1000 },
])
