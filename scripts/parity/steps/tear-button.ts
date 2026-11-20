import { defineSteps } from '../step.ts'

// 票根是 root 里每个票的 <button>（可访问名称 “标题: 副标题”），第一张是默认色调的删除确认。
// 撕动作是弹簧加固定步长物理，由 rAF 驱动（受假时钟控制）；入场和文字切换的 CSS 过渡走真实时间，
// 所以静止状态前先额外等一小段真实时间。拖动和飞行中途用 info；静止状态用 strict。
// 票根的铰链在票根左下角：从票根中心向右下拖 (22, 44) 超过撕开角度，向右 (30, 0) 只撕一小段。
const stub = (root: import('playwright').Locator): import('playwright').Locator => root.getByRole('button').first()
async function settle(page: import('playwright').Page): Promise<void> {
  await page.waitForTimeout(600)
}

export default defineSteps([
  { name: 'rest' },
  { name: 'hover-stub', run: ({ root, hover }) => hover(stub(root)), advance: 300 },
  { name: 'grab', run: ({ root, down }) => down(stub(root)), advance: 300, check: 'info' },
  { name: 'short-pull', run: ({ root, drag }) => drag(stub(root), 30, 0, { frames: 6, release: false }), advance: 300, check: 'info' },
  { name: 'release-short', run: ({ up }) => up(), advance: 2000 },
  { name: 'tear-through', run: ({ root, drag }) => drag(stub(root), 22, 44, { frames: 10, release: false }), advance: 120, check: 'info' },
  { name: 'flying', run: ({ up }) => up(), advance: 200, check: 'info' },
  { name: 'torn', advance: 1000, run: ({ page }) => settle(page) },
  { name: 'reprinted', advance: 2500, run: ({ page }) => settle(page) },
  { name: 'reprinted-settled', run: ({ page }) => settle(page) },
  { name: 'keyboard-focus', run: async ({ root, page }) => {
    await stub(root).focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
  }, advance: 300 },
  { name: 'keyboard-tear-start', run: ({ key }) => key('Enter'), advance: 250, check: 'info' },
  { name: 'keyboard-torn', advance: 1500, run: ({ page }) => settle(page) },
  { name: 'keyboard-reprinted', advance: 2500, run: ({ page }) => settle(page) },
  { name: 'danger-keyboard-tear', run: async ({ root, page, key }) => {
    await root.getByRole('button').nth(2).focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    await key('Space')
  }, advance: 1800 },
  { name: 'danger-torn', run: ({ page }) => settle(page) },
])
