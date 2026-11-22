import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'
import { LIGHT_FOCUS_RING_500 } from '../upstream-css.ts'

// 钉住带更新记录的事件日后，日志展开，卡片比默认的 400px 容器高。
// upstreamCss 里的聚焦环、图形颜色：a11y-adjustments.json 里记录的非文字对比度调整套到上游上，比较只看有意改动以外的部分。
export const options = defineStepOptions({
  box: { height: 620 },
  upstreamCss: `
    ${LIGHT_FOCUS_RING_500}
  `,
})

// 条形宽度在 rAF 里缓动（假时钟），透明度和日志展开是 CSS 过渡（真实时间）。
// 每一步先推进假时钟让缓动走完，再等真实时间让过渡播完，之后才是确定状态。

const bars = (root: Locator): Locator => root.getByRole('slider')

function settle(ms = 1000) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await page.waitForTimeout(700)
  }
}

// 指针移到条形区域横向 fraction 处（0 到 1），纵向取第一行条形。
function moveTo(fraction: number) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await bars(root).boundingBox()
    if (!box)
      throw new Error('找不到条形区域')
    await page.mouse.move(box.x + box.width * fraction, box.y + 30)
    await advanceClock(page, 50)
  }
}

function clickAt(fraction: number) {
  return async (ctx: StepContext): Promise<void> => {
    await moveTo(fraction)(ctx)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
  }
}

async function leave({ page }: StepContext): Promise<void> {
  await page.mouse.move(5, 5)
}

async function focusBars({ root }: StepContext): Promise<void> {
  await bars(root).focus()
}

export default defineSteps([
  { name: 'rest', run: settle(0) },
  { name: 'hover-mid-swell', run: moveTo(0.21), advance: 60, check: 'info' },
  { name: 'hover-settled', run: settle() },
  { name: 'hover-move', run: moveTo(0.78), advance: 1000 },
  { name: 'hover-move-settled', run: settle(0) },
  { name: 'pin-incident', run: clickAt(0.78), advance: 1000 },
  { name: 'pin-incident-settled', run: settle(0) },
  { name: 'leave-pinned', run: leave, advance: 1000 },
  { name: 'leave-pinned-settled', run: settle(0) },
  { name: 'close-day', run: ({ root }) => root.getByRole('button', { name: 'Close day' }).click(), advance: 1000 },
  { name: 'close-day-settled', run: settle(0) },
  { name: 'pin-quiet-day', run: clickAt(0.5), advance: 1000 },
  { name: 'pin-quiet-day-settled', run: settle(0) },
  { name: 'key-escape', run: async ({ key }) => {
    await key('Escape')
  }, advance: 1000 },
  { name: 'key-escape-settled', run: settle(0) },
  { name: 'key-left', run: async (ctx) => {
    await leave(ctx)
    await focusBars(ctx)
    await ctx.key('ArrowLeft')
  }, advance: 1000 },
  { name: 'key-left-settled', run: settle(0) },
  { name: 'key-home', run: ({ key }) => key('Home'), advance: 1000 },
  { name: 'key-home-settled', run: settle(0) },
  { name: 'key-enter', run: ({ key }) => key('Enter'), advance: 1000 },
  { name: 'key-enter-settled', run: settle(0) },
  { name: 'key-end-pinned', run: ({ key }) => key('End'), advance: 1000 },
  { name: 'key-end-pinned-settled', run: settle(0) },
  // 从最后一天往回 20 天是 Webhooks 的事件日（第 69 天），回车钉住后展开带更新记录的日志。
  { name: 'key-to-incident', run: async ({ key }) => {
    await key('Escape')
    await key('End')
    for (let i = 0; i < 20; i++)
      await key('ArrowLeft')
    await key('Enter')
  }, advance: 1000 },
  { name: 'key-to-incident-settled', run: settle(0) },
  { name: 'incident-close', run: ({ root }) => root.getByRole('button', { name: 'Close day' }).click(), advance: 1000 },
  { name: 'incident-close-settled', run: settle(0) },
])
