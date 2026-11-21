import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 演示比默认的 400px 容器高，加高容器，整个演示都参与比较。
export const options = defineStepOptions({ box: { height: 480 } })

// 弹簧模拟在 rAF 里跑（受假时钟控制）；滚动驱动的景深动画走真实时间的滚动位置。
// 松手速度用事件的 timeStamp（真实时间），所以拖动后先真实等待超过 60ms 再松手，让速度读数为 0（两边一致）。

const scroller = (root: Locator): Locator => root.locator('section[tabindex="0"]')

// 等弹簧落定，再给 CSS 过渡和滚动驱动的动画一点真实时间。
function settle(ms = 3000) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await page.waitForTimeout(400)
  }
}

function slowDrag(dx: number, frames = 10) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await scroller(root).boundingBox()
    if (!box)
      throw new Error('找不到滚动容器')
    const x = box.x + box.width / 2
    const y = box.y + 20
    await page.mouse.move(x, y)
    await page.mouse.down()
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(x + (dx * i) / frames, y)
      await advanceClock(page, 40)
    }
    await page.waitForTimeout(150)
    await page.mouse.up()
  }
}

export default defineSteps([
  { name: 'rest' },
  { name: 'next', run: ({ root, click }) => click(root.getByRole('button', { name: 'Next' })), advance: 3000 },
  { name: 'next-settled', run: settle(0) },
  { name: 'next-2', run: ({ root, click }) => click(root.getByRole('button', { name: 'Next' })), advance: 3000 },
  { name: 'prev', run: ({ root, click }) => click(root.getByRole('button', { name: 'Previous' })), advance: 3000 },
  { name: 'prev-settled', run: settle(0) },
  // 键盘：方向键走一张，End 跳到最后一张，Home 回到第一张。
  { name: 'key-right', run: async ({ page, root }) => {
    await scroller(root).focus()
    await page.keyboard.press('ArrowRight')
  }, advance: 3000 },
  { name: 'key-right-settled', run: settle(0) },
  { name: 'key-end', run: ({ key }) => key('End'), advance: 3000 },
  { name: 'key-end-settled', run: settle(0) },
  { name: 'key-home', run: ({ key }) => key('Home'), advance: 3000 },
  { name: 'key-home-settled', run: settle(0) },
  // 收藏：爱心从底部填满。
  { name: 'favorite', run: async ({ root, click }) => {
    await click(root.getByRole('button', { name: /^Save / }).nth(0))
  }, advance: 600 },
  { name: 'favorite-settled', run: settle(0) },
  // 拖一小段松手：回到最近的一张；拖得多就翻到下一张。
  { name: 'drag-short', run: slowDrag(-40, 6), advance: 3000 },
  { name: 'drag-short-settled', run: settle(0) },
  { name: 'drag-far', run: slowDrag(-260), advance: 3000 },
  { name: 'drag-far-settled', run: settle(0) },
])
