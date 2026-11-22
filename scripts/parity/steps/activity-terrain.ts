import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'
import { LIGHT_FOCUS_RING_500 } from '../upstream-css.ts'

// 进入视口时自动从平面升起并转过来（rAF 弹簧），起点取决于各自页面的加载时间。
// 画布一量过尺寸就会被写上 width 属性（水合之前没有），以这一刻作为共同起点；用 count 不等待。
// upstreamCss 里的聚焦环、图形颜色：a11y-adjustments.json 里记录的非文字对比度调整套到上游上，比较只看有意改动以外的部分。
export const options = defineStepOptions({
  upstreamCss: `
    ${LIGHT_FOCUS_RING_500}
  `,
  syncStart: {
    ready: async ({ root }) => (await root.locator('canvas[width]').count()) > 0,
  },
})

// 视图切换、转动都是弹簧模拟（rAF，受假时钟控制）。松手速度用事件的 timeStamp（真实时间），
// 所以拖动后先真实等待超过 80ms 再松手，让速度读数为 0（两边一致）。

const canvas = (root: Locator): Locator => root.locator('canvas')

async function point(root: Locator, fx: number, fy: number): Promise<{ x: number, y: number }> {
  const box = await canvas(root).boundingBox()
  if (!box)
    throw new Error('找不到画布')
  return { x: box.x + box.width * fx, y: box.y + box.height * fy }
}

function settle(ms = 3000) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await page.waitForTimeout(300)
  }
}

function hoverAt(fx: number, fy: number) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const p = await point(root, fx, fy)
    await page.mouse.move(p.x - 20, p.y)
    await page.mouse.move(p.x, p.y)
  }
}

// 从画布上一点按下，逐帧拖动 (dx, dy)，原地停一会儿再松手。
function dragFrom(fx: number, fy: number, dx: number, dy: number, frames = 10) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const from = await point(root, fx, fy)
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

export default defineSteps([
  { name: 'rest' },
  { name: 'hover-cell', run: hoverAt(0.55, 0.6), advance: 1500 },
  { name: 'hover-cell-settled', run: settle(0) },
  { name: 'flat-mid', run: ({ root, click }) => click(root.getByRole('button', { name: 'Flat' })), advance: 120, check: 'info' },
  { name: 'flat', run: settle() },
  { name: 'flat-hover', run: hoverAt(0.5, 0.5), advance: 1500 },
  { name: 'terrain', run: ({ root, click }) => click(root.getByRole('button', { name: 'Terrain' })), advance: 3000 },
  { name: 'terrain-settled', run: settle(0) },
  { name: 'key-arrows', run: async ({ root, key }) => {
    await canvas(root).focus()
    await key('ArrowLeft')
    await key('ArrowUp')
  }, advance: 1500 },
  { name: 'key-arrows-settled', run: settle(0) },
  { name: 'turn', run: dragFrom(0.5, 0.5, 90, 0), advance: 3000 },
  { name: 'turn-settled', run: settle(0) },
  { name: 'tilt-flat', run: dragFrom(0.5, 0.3, 0, -120), advance: 3000 },
  { name: 'tilt-flat-settled', run: settle(0) },
])
