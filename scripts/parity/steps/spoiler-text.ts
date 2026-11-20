import type { StepContext } from '../step.ts'
import { advanceClock, defineSteps, finishAnimations } from '../step.ts'

// 演示：<SpoilerText />（聊天里两条消息各藏一段文字）。
// 隐藏状态的斑点是随机生成的、每帧还在漂移，两边对不上，所以隐藏态和擦除波中途都用 info；
// 擦除结束后文字、按钮的状态是确定的，用 strict。
// 波 520ms + 淡出 360ms 由 rAF 驱动（受假时钟控制），文字的 blur/opacity 过渡走真实时间，所以结束后 finishAnimations。
function hidden(ctx: StepContext): ReturnType<StepContext['root']['getByRole']> {
  return ctx.root.getByRole('button', { name: 'Hidden text. Activate to reveal.' })
}

async function settle(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 1500)
  await finishAnimations(ctx.page)
}

async function clickFirst(ctx: StepContext): Promise<void> {
  const target = hidden(ctx).first()
  const box = await target.boundingBox()
  if (!box)
    throw new Error('找不到第一段隐藏文字')
  await ctx.page.mouse.move(box.x + box.width - 30, box.y + 8)
  await ctx.page.mouse.down()
  await ctx.page.mouse.up()
}

async function keyboardReveal(ctx: StepContext): Promise<void> {
  await hidden(ctx).first().focus()
  await ctx.key('Enter')
  await settle(ctx)
}

async function revealAll(ctx: StepContext): Promise<void> {
  await clickFirst(ctx)
  await settle(ctx)
  await keyboardReveal(ctx)
}

async function hideAgain(ctx: StepContext): Promise<void> {
  await ctx.click(ctx.root.getByRole('button', { name: 'Hide again' }))
  await advanceClock(ctx.page, 200)
}

export default defineSteps([
  { name: 'hidden', advance: 500, check: 'info' },
  { name: 'wave-mid', run: clickFirst, advance: 200, check: 'info' },
  { name: 'first-revealed', run: settle, check: 'info' }, // 第二段还藏着，斑点随机，只记录
  { name: 'keyboard-revealed', run: keyboardReveal },
  { name: 'hidden-again', run: hideAgain, check: 'info' },
  { name: 'revealed-twice', run: revealAll },
])
