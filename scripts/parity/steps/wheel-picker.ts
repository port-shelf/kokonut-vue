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

// 弹簧是 motion 的值（rAF，受假时钟控制），滚轮停止后的收尾是 120ms 的 setTimeout（假时钟）。
// 松手速度用事件的 timeStamp（真实时间）：拖动结束前真实地停 150ms，两边都当作“放置”（速度 0），可以 strict；
// 不停就松手的甩动，滑行距离由真实速度决定，只用 info。

const column = (root: Locator, name: string): Locator => root.getByRole('spinbutton', { name })

function settle(ms = 2500) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
  }
}

async function focusColumn(root: Locator, name: string): Promise<void> {
  const el = column(root, name)
  await el.waitFor()
  await el.focus()
}

function pressKeys(name: string, ...keys: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    await focusColumn(ctx.root, name)
    for (const k of keys)
      await ctx.key(k)
    await settle()(ctx)
  }
}

// 在滚轮列中心按下，竖直拖动 dy，逐帧推进假时钟；pause 为真时原地真实地停一下再松手。
function dragColumn(name: string, dy: number, options: { frames?: number, pause?: boolean } = {}) {
  const { frames = 10, pause = true } = options
  return async (ctx: StepContext): Promise<void> => {
    const { page } = ctx
    const box = await column(ctx.root, name).boundingBox()
    if (!box)
      throw new Error('找不到滚轮列')
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(x, y + (dy * i) / frames)
      await advanceClock(page, 40)
    }
    if (pause) {
      await page.mouse.move(x, y + dy)
      await page.waitForTimeout(150)
    }
    await page.mouse.up()
    await settle(3000)(ctx)
  }
}

// 点滚轮列中心往下 / 往上 offset 像素的位置。
function tapColumn(name: string, offset: number) {
  return async (ctx: StepContext): Promise<void> => {
    const { page } = ctx
    const box = await column(ctx.root, name).boundingBox()
    if (!box)
      throw new Error('找不到滚轮列')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + offset)
    await page.mouse.down()
    await page.mouse.up()
    await settle()(ctx)
  }
}

function scrollColumn(name: string, deltaY: number) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.hover(column(ctx.root, name))
    await ctx.page.mouse.wheel(0, deltaY)
    await settle()(ctx)
  }
}

export default defineSteps([
  { name: 'rest' },
  { name: 'focus', run: async ({ root }) => focusColumn(root, 'Hours'), advance: 300 },
  { name: 'hours-up', run: pressKeys('Hours', 'ArrowUp', 'ArrowUp', 'ArrowUp') },
  { name: 'hours-down', run: pressKeys('Hours', 'ArrowDown') },
  { name: 'hours-page-up', run: pressKeys('Hours', 'PageUp') },
  { name: 'hours-wrap-end', run: pressKeys('Hours', 'End') },
  { name: 'hours-wrap-up', run: pressKeys('Hours', 'ArrowUp') },
  { name: 'hours-home', run: pressKeys('Hours', 'Home') },
  { name: 'hours-wrap-down', run: pressKeys('Hours', 'ArrowDown') },
  { name: 'minutes-page-down', run: pressKeys('Minutes', 'PageDown') },
  { name: 'period-pm', run: pressKeys('AM or PM', 'ArrowUp') },
  { name: 'period-clamp', run: pressKeys('AM or PM', 'ArrowUp') },
  { name: 'period-am', run: pressKeys('AM or PM', 'Home') },
  { name: 'period-clamp-down', run: pressKeys('AM or PM', 'ArrowDown') },
  { name: 'tap-row-below', run: tapColumn('Minutes', 36) },
  { name: 'tap-row-above', run: tapColumn('Hours', -36) },
  { name: 'wheel-minutes', run: scrollColumn('Minutes', 240) },
  { name: 'wheel-period', run: scrollColumn('AM or PM', 120) },
  { name: 'drag-place', run: dragColumn('Minutes', -80) },
  { name: 'drag-place-back', run: dragColumn('Hours', 110) },
  { name: 'drag-past-end', run: dragColumn('AM or PM', -90) },
  { name: 'drag-past-start', run: dragColumn('AM or PM', 120) },
  // 甩动：滑行的距离由真实时间决定，两边不同，只记录。
  { name: 'flick', run: dragColumn('Minutes', 100, { frames: 3, pause: false }), check: 'info' },
])
