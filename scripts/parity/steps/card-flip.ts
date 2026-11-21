import type { Locator, Page } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 上游懒加载的演示会留下光栅化状态，正面（translateZ 那层）的文字比全新绘制低 1px；两边都先重新绘制一次再比。
export const options = defineStepOptions({ repaint: true, box: { height: 460 } })

// 卡片是弹簧模拟（rAF，受假时钟控制）。悬停倾斜是 CSS 过渡（500ms，走真实时间）。
// 松手速度用的是事件的 timeStamp（真实时间），所以慢速拖动要在松手前真实等待超过 80ms，
// 让速度读数为 0（两边一致）；快速甩动的结果取决于真实时间，只用 info。
// 静止状态前先推进假时钟让弹簧落定，再多等一段真实时间让倾斜过渡结束。
function settle(ms: number) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await page.waitForTimeout(700)
  }
}

const card = (root: Locator): Locator => root.getByRole('group')

async function point(target: Locator, fx: number, fy: number): Promise<{ x: number, y: number }> {
  const box = await target.boundingBox()
  if (!box)
    throw new Error('找不到卡片')
  return { x: box.x + box.width * fx, y: box.y + box.height * fy }
}

// 按下、逐帧拖动后在原地停一会儿（让速度读数归零）再松手。
function slowDrag(dx: number, dy: number, frames = 10) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const from = await point(card(root), 0.5, 0.5)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(from.x + (dx * i) / frames, from.y + (dy * i) / frames)
      await advanceClock(page, 40)
    }
    await page.waitForTimeout(150)
    await page.mouse.up()
  }
}

async function clickAt(page: Page, root: Locator, fx: number, fy: number): Promise<void> {
  const at = await point(card(root), fx, fy)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.up()
}

export default defineSteps([
  { name: 'rest' },
  { name: 'hover-tilt', run: async ({ page, root }) => {
    const at = await point(card(root), 0.85, 0.2)
    await page.mouse.move(at.x, at.y)
  }, advance: 100, check: 'info' },
  { name: 'hover-settled', run: settle(300) },
  // 点右半边：右半边被推开，卡片翻到背面。
  { name: 'click-right', run: ({ page, root }) => clickAt(page, root, 0.8, 0.5), advance: 150, check: 'info' },
  { name: 'back', run: settle(2000) },
  // 点左半边：回到正面。
  { name: 'click-left', run: ({ page, root }) => clickAt(page, root, 0.2, 0.5), advance: 2000 },
  { name: 'front', run: settle(0) },
  // 拖到一半（约 120°）停住再松手：落到背面。
  { name: 'drag-mid', run: async ({ page, root }) => {
    const from = await point(card(root), 0.5, 0.5)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    for (let i = 1; i <= 10; i++) {
      await page.mouse.move(from.x + 20 * i, from.y)
      await advanceClock(page, 40)
    }
  }, check: 'info' },
  { name: 'drag-mid-release', run: async ({ page }) => {
    await page.waitForTimeout(150)
    await page.mouse.up()
  }, advance: 200, check: 'info' },
  { name: 'back-by-drag', run: settle(2000) },
  // 只拖一点点（约 36°）就松手：弹回背面。
  { name: 'drag-short', run: slowDrag(-60, 0, 6), advance: 2000 },
  { name: 'short-settled', run: settle(0) },
  // 往上拖不会转（y 轴）。
  { name: 'drag-vertical', run: slowDrag(0, 120, 6), advance: 2000 },
  { name: 'vertical-settled', run: settle(0) },
  // 往回拖满：回到正面。
  { name: 'drag-back', run: slowDrag(-200, 0, 10), advance: 2000 },
  { name: 'front-again', run: settle(0) },
  // 快速甩动：落点取决于真实时间，只看中途和结果的大致情况。
  { name: 'flick', run: ({ root, drag }) => drag(card(root), 120, 0, { frames: 3, frameMs: 8 }), advance: 150, check: 'info' },
  { name: 'flick-settled', run: settle(3000), check: 'info' },
  // 键盘：聚焦环、Enter、Space。
  { name: 'keyboard-focus', run: async ({ page, root }) => {
    await page.mouse.move(5, 395)
    await card(root).focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
  }, advance: 100 },
  { name: 'key-enter', run: ({ key }) => key('Enter'), advance: 2000 },
  { name: 'key-enter-settled', run: settle(0) },
  { name: 'key-space', run: ({ key }) => key('Space'), advance: 2000 },
  { name: 'key-space-settled', run: settle(0) },
])
