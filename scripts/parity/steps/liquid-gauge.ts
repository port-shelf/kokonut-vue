import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'
import { LIGHT_FOCUS_RING_500 } from '../upstream-css.ts'

// upstreamCss 里的聚焦环、图形颜色：a11y-adjustments.json 里记录的非文字对比度调整套到上游上，比较只看有意改动以外的部分。
export const options = defineStepOptions({
  upstreamCss: `
    ${LIGHT_FOCUS_RING_500}
  `,
})

// 弹簧和气泡都在 rAF 里跑（受假时钟控制）。上升时的气泡位置按 Math.random 生成，所以动画中途只用 info，
// 等气泡全部破掉、水面回到水平后再用 strict 比较。

const gauge = (root: Locator): Locator => root.getByRole('slider')

function settle(ms = 4000) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await page.waitForTimeout(400)
  }
}

// 在容器里按下的位置：横向中间，纵向取容器高度的比例（0 在顶部）。
function pressAt(fraction: number, frames = 6) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await gauge(root).boundingBox()
    if (!box)
      throw new Error('找不到仪表')
    const x = box.x + box.width / 2
    await page.mouse.move(x, box.y + box.height * 0.5)
    await page.mouse.down()
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(x, box.y + box.height * (0.5 + ((fraction - 0.5) * i) / frames))
      await advanceClock(page, 40)
    }
    await page.mouse.up()
  }
}

export default defineSteps([
  { name: 'rest' },
  { name: 'key-up', run: async ({ root, key }) => {
    await gauge(root).focus()
    await key('ArrowUp')
  }, advance: 150, check: 'info' },
  { name: 'key-up-settled', run: settle() },
  { name: 'key-shift-down', run: ({ key }) => key('Shift+ArrowDown'), advance: 4000 },
  { name: 'key-shift-down-settled', run: settle(0) },
  { name: 'key-end', run: ({ key }) => key('End'), advance: 4000 },
  { name: 'key-end-settled', run: settle(0) },
  { name: 'key-home', run: ({ key }) => key('Home'), advance: 4000 },
  { name: 'key-home-settled', run: settle(0) },
  { name: 'press-mid-flight', run: pressAt(0.3), advance: 200, check: 'info' },
  { name: 'press-settled', run: settle() },
  { name: 'page-up', run: ({ key }) => key('PageUp'), advance: 4000 },
  { name: 'page-up-settled', run: settle(0) },
])
