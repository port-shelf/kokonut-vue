import { advanceClock, defineSteps } from '../step.ts'

// 一个按钮（Connect account），周围是铁屑场（radius 64）。画布用 rAF 驱动，假时钟能管住。
// 鼠标进入场内时铁屑朝光标转，进入按钮时整体被吸向按钮；键盘聚焦（focus-visible）也会吸住。
export default defineSteps([
  { name: 'rest' },
  { name: 'field-enter', run: async ({ root, page }) => {
    const box = await root.getByRole('button').boundingBox()
    if (!box)
      throw new Error('找不到按钮')
    await page.mouse.move(box.x + box.width + 30, box.y - 30)
  }, advance: 60, check: 'info' },
  { name: 'field', advance: 900 },
  { name: 'field-moved', run: async ({ root, page }) => {
    const box = await root.getByRole('button').boundingBox()
    if (!box)
      throw new Error('找不到按钮')
    await page.mouse.move(box.x - 40, box.y + box.height + 25, { steps: 6 })
    await advanceClock(page, 100)
  }, advance: 900 },
  { name: 'button-hover', run: ({ root, hover }) => hover(root.getByRole('button')), advance: 900 },
  { name: 'button-press', run: ({ page }) => page.mouse.down(), advance: 400 },
  { name: 'button-release', run: ({ page }) => page.mouse.up(), advance: 900 },
  { name: 'leave-mid', run: ({ page }) => page.mouse.move(900, 650), advance: 80, check: 'info' },
  { name: 'leave', advance: 1200 },
  // 键盘：Tab 聚焦（focus-visible）后铁屑被吸住，失焦后回到静止。
  { name: 'keyboard-focus', run: ({ page }) => page.keyboard.press('Tab'), advance: 1000 },
  { name: 'keyboard-blur', run: ({ page }) => page.keyboard.press('Shift+Tab'), advance: 1000 },
])
