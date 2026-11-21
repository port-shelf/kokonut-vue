import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示比 720×400 的容器高（页脚在容器外），用 box 把容器加高。
export const options = defineStepOptions({ box: { height: 480 } })

// 楔形、读数是 motion 的值（rAF，受假时钟控制），读数滚动是 CSS 过渡（真实时间）：每个动作后先推进假时钟，再等真实时间。
// 松手速度用事件 timeStamp（真实时间）：拖动结束前真实地停 150ms，当作“放置”（速度 0），可以 strict；不停就松手的甩动只用 info。

const dial = (root: Locator): Locator => root.locator('svg.touch-none')
const knob = (root: Locator): Locator => root.getByRole('slider')
const button = (root: Locator, name: string): Locator => root.getByRole('button', { name, exact: true })

function settle(ms = 1500) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await finishAnimations(page)
    await page.waitForTimeout(400)
  }
}

async function focusKnob(root: Locator): Promise<void> {
  const el = knob(root)
  await el.waitFor()
  await el.focus()
}

function pressKeys(...keys: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    await focusKnob(ctx.root)
    for (const k of keys)
      await ctx.key(k)
    await settle()(ctx)
  }
}

// 表盘上的点：minutes 是从正上方顺时针的分钟数，r 是 viewBox 单位的半径（表盘 340 宽）。
async function dialPoint(root: Locator, r: number, minutes: number): Promise<[number, number]> {
  const box = await dial(root).boundingBox()
  if (!box)
    throw new Error('找不到表盘')
  const scale = box.width / 340
  const a = (minutes / 1440) * Math.PI * 2
  return [box.x + (170 + r * Math.sin(a)) * scale, box.y + (170 - r * Math.cos(a)) * scale]
}

// 从读数滑块的 aria-valuetext（“16:00 to 17:00 Paris time, …”）读出楔形当前的起止分钟数。
async function edges(root: Locator): Promise<{ start: number, end: number }> {
  const text = (await knob(root).getAttribute('aria-valuetext')) ?? ''
  const match = /(\d\d):(\d\d) to (\d\d):(\d\d)/.exec(text)
  if (!match)
    throw new Error(`读不出时间：${text}`)
  const start = Number(match[1]) * 60 + Number(match[2])
  let end = Number(match[3]) * 60 + Number(match[4])
  if (end < start)
    end += 1440
  return { start, end }
}

// 在表盘上从 (r0, m0) 拖到 (r1, m1)，中途分几帧，最后停 150ms 再松手，保证释放速度为 0。
function dialDrag(from: [number, number], to: [number, number], options: { frames?: number, pause?: boolean } = {}) {
  const { frames = 10, pause = true } = options
  return async ({ page, root }: StepContext): Promise<void> => {
    const [x0, y0] = await dialPoint(root, from[0], from[1])
    const [x1, y1] = await dialPoint(root, to[0], to[1])
    await page.mouse.move(x0, y0)
    await page.mouse.down()
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(x0 + ((x1 - x0) * i) / frames, y0 + ((y1 - y0) * i) / frames)
      await advanceClock(page, 40)
    }
    if (pause) {
      await page.mouse.move(x1, y1)
      // 松手速度读的是 motion 值的 getVelocity（按假时钟，超过 30ms 没更新就是 0），所以假时钟也要走过去。
      await advanceClock(page, 100)
    }
    await page.mouse.up()
    await settle(2000)({ page, root } as StepContext)
  }
}

export default defineSteps([
  { name: 'rest' },
  { name: 'hover-ring', run: async ({ page, root }) => {
    const [x, y] = await dialPoint(root, 100, 600)
    await page.mouse.move(x, y)
    await advanceClock(page, 300)
    await page.waitForTimeout(400)
  } },
  { name: 'focus', run: async ({ root }) => focusKnob(root), advance: 400 },
  { name: 'arrow-right', run: pressKeys('ArrowRight', 'ArrowRight', 'ArrowRight') },
  { name: 'shift-arrow', run: pressKeys('Shift+ArrowRight') },
  { name: 'arrow-left', run: pressKeys('ArrowLeft') },
  { name: 'page-up', run: pressKeys('PageUp', 'PageUp', 'PageUp') },
  { name: 'longer-key', run: pressKeys('+', '+') },
  { name: 'shorter-key', run: pressKeys('-') },
  { name: 'shorter-button', run: async (ctx) => {
    await ctx.click(button(ctx.root, 'Shorter'))
    await settle()(ctx)
  } },
  { name: 'longer-button', run: async (ctx) => {
    await ctx.click(button(ctx.root, 'Longer'))
    await ctx.click(button(ctx.root, 'Longer'))
    await settle()(ctx)
  } },
  { name: 'best-time', run: async (ctx) => {
    await ctx.click(button(ctx.root, 'Find best time'))
    await settle(2500)(ctx)
  } },
  { name: 'press-elsewhere', run: async (ctx) => {
    const [x, y] = await dialPoint(ctx.root, 100, 960)
    await ctx.page.mouse.move(x, y)
    await ctx.page.mouse.down()
    await advanceClock(ctx.page, 40)
    await ctx.page.waitForTimeout(150)
    await ctx.page.mouse.up()
    await settle(2500)(ctx)
  } },
  { name: 'drag-move', run: dialDrag([100, 960], [100, 1200]) },
  { name: 'drag-end-edge', run: async (ctx) => {
    const { end } = await edges(ctx.root)
    await dialDrag([120, end], [120, end + 120])(ctx)
  } },
  { name: 'drag-start-edge', run: async (ctx) => {
    const { start } = await edges(ctx.root)
    await dialDrag([120, start], [120, start - 90])(ctx)
  } },
  { name: 'drag-past-midnight', run: dialDrag([100, 1200], [100, 60], { frames: 20 }) },
  // 甩动：滑行的距离由真实时间决定，两边不同，只记录。
  { name: 'flick', run: dialDrag([100, 60], [100, 400], { frames: 4, pause: false }), check: 'info' },
])
