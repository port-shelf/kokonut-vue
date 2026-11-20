import type { StepContext } from '../step.ts'
import { defineSteps } from '../step.ts'

// 演示：<SwooshText text="Extruded" class="text-6xl" />，没有自动播放，不需要同步起点。
// 光和键帽的弹簧由 requestAnimationFrame 驱动（受假时钟控制），pointermove 是真实事件；
// 弹簧中途用 info，推进到足够久、弹簧静止后的帧用 strict。
async function moveToKey(ctx: StepContext, index: number, dx = 0, dy = 0): Promise<void> {
  const box = await ctx.root.locator('[data-key]').nth(index).boundingBox()
  if (!box)
    throw new Error('找不到字母')
  await ctx.page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy, { steps: 4 })
}

async function pressKey(ctx: StepContext): Promise<void> {
  await moveToKey(ctx, 3)
  await ctx.page.mouse.down()
}

export default defineSteps([
  { name: 'rest' },
  { name: 'light-from-right', run: ctx => moveToKey(ctx, 7, 260, -60), advance: 120, check: 'info' },
  { name: 'light-from-right-settled', advance: 2000 },
  { name: 'hover-key', run: ctx => moveToKey(ctx, 2), advance: 2000 },
  { name: 'press-key', run: pressKey, advance: 1500 },
  { name: 'release-key', run: ctx => ctx.page.mouse.up(), advance: 1500 },
  { name: 'light-from-below', run: ctx => moveToKey(ctx, 4, 0, 200), advance: 2000 },
  { name: 'leave', run: ctx => ctx.page.mouse.move(5, 5), advance: 2500 },
])
