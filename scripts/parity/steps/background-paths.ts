import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 演示的最小高度是 560（min-h-[560px]），默认 400 的容器会裁掉下面。
// 画布一量过尺寸就会被写上 width 属性（水合之前没有），以这一刻作为共同起点：
// 入场动画按 rAF 的时间画线，流动的相位按帧间隔累计，两边必须从同一帧开始。用 count 不等待。
// 没有 upstreamCss：说明文字的对比度已达标（线比笔画细，按平均色算），没有改任何颜色。
export const options = defineStepOptions({
  box: { height: 560 },
  syncStart: {
    ready: async ({ root }) => (await root.locator('canvas[width]').count()) > 0,
  },
})

const canvas = (root: Locator): Locator => root.locator('canvas')

async function point(root: Locator, fx: number, fy: number): Promise<{ x: number, y: number }> {
  const box = await canvas(root).boundingBox()
  if (!box)
    throw new Error('找不到画布')
  return { x: box.x + box.width * fx, y: box.y + box.height * fy }
}

// 每次移动之间假时钟走一帧（16ms）。
function sweep(from: [number, number], to: [number, number], frames = 8) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const a = await point(root, from[0], from[1])
    const b = await point(root, to[0], to[1])
    await page.mouse.move(a.x, a.y)
    await advanceClock(page, 16)
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(a.x + ((b.x - a.x) * i) / frames, a.y + ((b.y - a.y) * i) / frames)
      await advanceClock(page, 16)
    }
  }
}

export default defineSteps([
  // 入场动画（1.4s + 错开）画完之后。
  { name: 'rest', advance: 3000 },
  // 指针进入：线开始往外分开，中途帧只记录。
  { name: 'hover-early', run: async ({ page, root }) => {
    const p = await point(root, 0.3, 0.4)
    await page.mouse.move(p.x, p.y)
  }, advance: 100, check: 'info' },
  { name: 'hover-settled', advance: 1500 },
  { name: 'move-early', run: sweep([0.3, 0.4], [0.7, 0.6]), advance: 50, check: 'info' },
  { name: 'move-settled', advance: 1500 },
  // 点击不触发任何东西，包括点在默认内容上。
  { name: 'click-on-text', run: async (ctx) => {
    const box = await ctx.root.locator('h2').boundingBox()
    if (!box)
      throw new Error('找不到标题')
    await ctx.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await advanceClock(ctx.page, 50)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
  }, advance: 1500 },
  // 指针移出：线合拢回到静止。
  { name: 'leave-early', run: async ({ page }) => {
    await page.mouse.move(1100, 700)
  }, advance: 100, check: 'info' },
  { name: 'leave-settled', advance: 3000 },
])
