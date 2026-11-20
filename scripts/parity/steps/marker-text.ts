import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示：<MarkerText>（标题和段落里五种手绘标记，进入视口时按阅读顺序画一遍，画完出现 Replay）。
// 标记的绘制由 CSS transition（真实时间）驱动，所以 strict 步骤要在 finishAnimations 之后截图；
// 画到一半的状态只用 info。
function replayButton(ctx: StepContext): ReturnType<StepContext['root']['getByRole']> {
  return ctx.root.getByRole('button', { name: 'Replay' })
}

// 以第一次出现 data-mark 的标记层（两边都有 svg 的 mask）为起点：mask 出现说明已经测量完。
async function ready(ctx: StepContext): Promise<boolean> {
  return (await ctx.root.locator('svg mask').count()) > 0
}

async function drawn(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 6000)
  await finishAnimations(ctx.page)
}

async function replay(ctx: StepContext): Promise<void> {
  await ctx.click(replayButton(ctx))
  await advanceClock(ctx.page, 300)
}

async function replayDone(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 6000)
  await finishAnimations(ctx.page)
}

export const options = defineStepOptions({ syncStart: { ready } })

export default defineSteps([
  { name: 'drawing', advance: 1500, check: 'info' },
  { name: 'drawn', run: drawn },
  { name: 'replay-start', run: replay, check: 'info' },
  { name: 'replayed', run: replayDone },
])
