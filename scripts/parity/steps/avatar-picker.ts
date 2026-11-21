import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 卡片（约 560px 高）比默认的 400px 容器高。
export const options = defineStepOptions({ box: { height: 600 } })

// 弹簧、变形和共享元素飞行都是 motion 的值（rAF，受假时钟控制）；松手速度用事件的 timeStamp（真实时间），
// 所以拖动结束前原地多发几次 pointermove，让速度采样窗口里的 x 全部相同，速度为 0，两边一致。
// 随机的帧（打乱）、眨眼的时间只用 info。

const coin = (root: Locator): Locator => root.getByRole('img', { name: /^Selected avatar/ })
const slot = (root: Locator, n: number): Locator => root.getByRole('button', { name: new RegExp(`^Option ${n}:`) })
const nameInput = (root: Locator): Locator => root.getByLabel('Display name')

// 弹簧走完，两边停在同一个状态。
function settle(ms = 3000) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await finishAnimations(page)
  }
}

function tapCoin() {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(coin(ctx.root))
    await settle()(ctx)
  }
}

// 在硬币上按下，逐帧横向拖动，原地停住再松手。
function dragCoin(dx: number) {
  return async (ctx: StepContext): Promise<void> => {
    const { page } = ctx
    const box = await coin(ctx.root).boundingBox()
    if (!box)
      throw new Error('找不到硬币')
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    const frames = 10
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(x + (dx * i) / frames, y)
      await advanceClock(page, 40)
    }
    for (let i = 0; i < 7; i++) {
      await page.mouse.move(x + dx, y)
      await advanceClock(page, 40)
    }
    await page.mouse.up()
    await settle()(ctx)
  }
}

function typeName(text: string) {
  return async (ctx: StepContext): Promise<void> => {
    const input = nameInput(ctx.root)
    await input.waitFor()
    await input.focus()
    await ctx.page.keyboard.press('ControlOrMeta+a')
    await ctx.type(text, 30)
    await settle(1500)(ctx)
  }
}

export default defineSteps([
  { name: 'rest' },
  { name: 'hover-coin', run: ({ root, hover }) => hover(coin(root)), advance: 1500 },
  { name: 'hover-slot', run: ({ root, hover }) => hover(slot(root, 3)), advance: 600 },
  { name: 'type-name', run: typeName('Ada Lovelace') },
  { name: 'short-name', run: typeName('A') },
  { name: 'empty-name', run: async (ctx) => {
    await nameInput(ctx.root).focus()
    await ctx.page.keyboard.press('ControlOrMeta+a')
    await ctx.key('Backspace')
    await settle(1500)(ctx)
  } },
  { name: 'long-name', run: typeName('Grace Brewster Murray Hopper the Admiral') },
  { name: 'tap-coin', run: tapCoin() },
  { name: 'drag-half-turn', run: dragCoin(128) },
  // 拖动正好是整数个半圈（128px = 180°）：弹簧起点就是终点，落地后转盘回到 0°，两边一致。
  // 拖动停在半圈中间（例如 -260px）时，我们这边落地后转盘和骰子会停在旧角度：motion-dom 的 scheduleRender 用 time.now() 去重，
  // 假时钟下同一帧内的第二次渲染请求被丢掉；真实时钟下没有这个问题（见 drag-leftover）。
  { name: 'drag-back', run: dragCoin(-256) },
  { name: 'pick-slot', run: async (ctx) => {
    await ctx.click(slot(ctx.root, 3))
    await settle()(ctx)
  } },
  { name: 'pick-slot-again', run: async (ctx) => {
    await ctx.click(slot(ctx.root, 5))
    await settle()(ctx)
  } },
  { name: 'tap-after-pick', run: tapCoin() },
  { name: 'keys', run: async (ctx) => {
    const first = slot(ctx.root, 1)
    await first.waitFor()
    await first.focus()
    await ctx.key('End')
    await ctx.key('ArrowRight')
    await ctx.key('ArrowDown')
    await ctx.key('Enter')
    await settle()(ctx)
  } },
  // 拖动停在半圈中间：上面说的假时钟问题会让我们这边的转盘停在旧角度，只记录。
  { name: 'drag-leftover', run: dragCoin(-260), check: 'info' },
  // 打乱的步数由 Math.random 决定，两边不同。
  { name: 'shuffle-mid', run: ({ root, click }) => click(root.getByRole('button', { name: 'Shuffle avatar' })), advance: 600, check: 'info' },
  { name: 'shuffle-end', run: settle(8000), check: 'info' },
])
