import type { StepContext } from '../step.ts'
import { defineStepOptions, defineSteps } from '../step.ts'

// 演示比默认的 400px 容器高，加高容器，整个演示都参与比较。
export const options = defineStepOptions({ box: { height: 540 } })

// 演示：<ShadowText as="h2">Golden hour, every day.</ShadowText>，影子由 rAF 缓动（受假时钟控制），
// 太阳位置读读者的真实时钟，两边同一时刻加载所以一致；pointermove 是真实事件。
// 缓动中途用 info，推进到足够久、影子静止后的帧用 strict。
async function moveTo(ctx: StepContext, dx: number, dy: number): Promise<void> {
  const box = await ctx.root.locator('[data-letter]').first().boundingBox()
  if (!box)
    throw new Error('找不到字母')
  await ctx.page.mouse.move(box.x + dx, box.y + dy, { steps: 4 })
}

export default defineSteps([
  { name: 'rest', advance: 3000 },
  { name: 'lamp-left-settling', run: ctx => moveTo(ctx, -80, 40), advance: 120, check: 'info' },
  { name: 'lamp-left', advance: 3000 },
  { name: 'lamp-below', run: ctx => moveTo(ctx, 300, 160), advance: 3000 },
  { name: 'leave', run: ctx => ctx.page.mouse.move(5, 5), advance: 3000 },
])
