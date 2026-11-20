import type { StepContext } from '../step.ts'
import { advanceClock, defineSteps } from '../step.ts'

// 演示：<CradleText />（默认 intro 开、bounce 0.97）。摆动由 requestAnimationFrame 驱动（受假时钟控制），
// pointer 事件是真实事件；摆动中途用 info，推进到整组静止（能量低于阈值后停止循环）后的帧用 strict。
// 首次进入视口 400ms 后会拉起第一个字母放手，所以第一帧先推进到静止。
async function lettersBox(ctx: StepContext): Promise<{ x: number, y: number, width: number, height: number }> {
  const box = await ctx.root.locator('[data-letter]').first().boundingBox()
  const last = await ctx.root.locator('[data-letter]').last().boundingBox()
  if (!box || !last)
    throw new Error('找不到字母')
  return { x: box.x, y: box.y, width: last.x + last.width - box.x, height: box.height }
}

async function tap(ctx: StepContext): Promise<void> {
  const box = await lettersBox(ctx)
  const x = box.x + box.width * 0.5
  const y = box.y + box.height * 0.6
  await ctx.page.mouse.move(x, y)
  await ctx.page.mouse.down()
  await ctx.page.mouse.up()
}

async function pullLast(ctx: StepContext): Promise<void> {
  const box = await lettersBox(ctx)
  const x = box.x + box.width - 12
  const y = box.y + box.height * 0.6
  await ctx.page.mouse.move(x, y)
  await ctx.page.mouse.down()
  await ctx.page.mouse.move(x + 60, y, { steps: 4 })
  await advanceClock(ctx.page, 200)
}

async function sweep(ctx: StepContext): Promise<void> {
  const box = await lettersBox(ctx)
  const y = box.y + box.height * 0.6
  await ctx.page.mouse.move(box.x - 30, y)
  await ctx.page.mouse.move(box.x + 30, y, { steps: 3 })
}

export default defineSteps([
  { name: 'rest', advance: 8000 },
  { name: 'tap-ringing', run: tap, advance: 150, check: 'info' },
  { name: 'tap-settled', advance: 10000 },
  { name: 'pull-held', run: pullLast, check: 'info' },
  { name: 'released-ringing', run: ctx => ctx.page.mouse.up(), advance: 200, check: 'info' },
  { name: 'released-settled', advance: 10000 },
  { name: 'sweep-ringing', run: sweep, advance: 100, check: 'info' },
  { name: 'sweep-settled', advance: 10000 },
])
