import type { StepContext } from '../step.ts'
import { advanceClock, defineSteps } from '../step.ts'

// 演示：<PluckedText />（默认 tension 1、strum 开）。弦的运动由 requestAnimationFrame 驱动（受假时钟控制），
// pointer 事件是真实事件；弦振动中途用 info，推进到弦静止（能量低于阈值后停止循环）后的帧用 strict。
// 首次进入视口会轻轻拨一下，所以第一帧先推进到静止。
async function stringBox(ctx: StepContext): Promise<{ x: number, y: number, width: number }> {
  const box = await ctx.root.locator('svg').first().boundingBox()
  if (!box)
    throw new Error('找不到弦')
  return box
}

async function pluck(ctx: StepContext): Promise<void> {
  const box = await stringBox(ctx)
  await ctx.page.mouse.move(box.x + box.width * 0.4, box.y)
  await ctx.page.mouse.down()
  await ctx.page.mouse.move(box.x + box.width * 0.4, box.y + 40, { steps: 4 })
  await advanceClock(ctx.page, 200)
}

async function drag(ctx: StepContext): Promise<void> {
  const box = await stringBox(ctx)
  await ctx.page.mouse.move(box.x + box.width * 0.7, box.y - 30, { steps: 4 })
  await advanceClock(ctx.page, 200)
}

async function strum(ctx: StepContext): Promise<void> {
  const box = await stringBox(ctx)
  await ctx.page.mouse.move(box.x + box.width * 0.5, box.y - 40)
  await ctx.page.mouse.move(box.x + box.width * 0.5 + 10, box.y + 40, { steps: 3 })
}

export default defineSteps([
  { name: 'rest', advance: 8000 },
  { name: 'pluck-held', run: pluck, check: 'info' },
  { name: 'pull-along', run: drag, check: 'info' },
  { name: 'released-ringing', run: ctx => ctx.page.mouse.up(), advance: 150, check: 'info' },
  { name: 'released-settled', advance: 6000 },
  { name: 'strum-ringing', run: strum, advance: 100, check: 'info' },
  { name: 'strum-settled', advance: 6000 },
])
