import { defineSteps } from '../step.ts'

// 抽屉和遮罩传送到 body，打开后的步骤都截整个页面。
export default defineSteps([
  { name: 'rest' },
  { name: 'open', run: ({ root, click }) => click(root.getByRole('button')), advance: 150, capture: 'viewport', check: 'info' },
  { name: 'peek', advance: 1000, capture: 'viewport' },
  { name: 'expand', run: ({ page }) => page.getByRole('button', { name: /order details/i }).click(), advance: 1200, capture: 'viewport' },
  { name: 'express', run: ({ page }) => page.getByRole('radio', { name: /express/i }).check({ force: true }), advance: 800, capture: 'viewport' },
  { name: 'collapse', run: ({ page }) => page.getByRole('button', { name: /hide details/i }).click(), advance: 1200, capture: 'viewport' },
  { name: 'escape', run: ({ key }) => key('Escape'), advance: 1500, capture: 'viewport' },
])
