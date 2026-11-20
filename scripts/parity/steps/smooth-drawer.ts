import { defineSteps } from '../step.ts'

// 抽屉和遮罩传送到 body，打开后的步骤都截整个页面。
export default defineSteps([
  { name: 'rest' },
  { name: 'open', run: ({ root, click }) => click(root.getByRole('button')), advance: 150, capture: 'viewport', check: 'info' },
  { name: 'peek', advance: 1000, capture: 'viewport' },
  { name: 'expand', run: ({ page }) => page.getByRole('button', { name: /order details/i }).click(), advance: 1200, capture: 'viewport' },
  { name: 'express', run: ({ page }) => page.getByRole('radio', { name: /express/i }).check({ force: true }), advance: 800, capture: 'viewport' },
  { name: 'collapse', run: ({ page }) => page.getByRole('button', { name: /hide details/i }).click(), advance: 1200, capture: 'viewport' },
  // 上游 vaul 在 CSS 关闭过渡的 transitionend 之后才把焦点还给触发按钮，CSS 过渡走真实时间、不受假时钟控制，
  // 所以按下 Escape 后先等一段真实时间，让两边都把焦点还回去（之后两边的按钮都是 :focus-visible，都显示聚焦环）。
  { name: 'escape', run: async ({ key, page }) => {
    await key('Escape')
    await page.waitForTimeout(800)
  }, advance: 1500, capture: 'viewport' },
])
