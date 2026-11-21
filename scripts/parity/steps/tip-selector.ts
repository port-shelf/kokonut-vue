import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 整张卡片比默认的 720×400 容器高。
// upstreamCss：把 a11y-adjustments.json 里记录的 2 处对比度调整套到上游上，比较只看这些有意改动以外的部分。
export const options = defineStepOptions({
  box: { height: 560 },
  upstreamCss: `
    html:not(.dark) .preview-surface .text-\\[10px\\].text-zinc-400 { color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface .text-\\[10px\\].dark\\:text-zinc-500 { color: oklch(70.5% 0.015 286.067) !important; }
    html:not(.dark) .preview-surface .bg-emerald-600 { background-color: oklch(50.8% 0.118 165.612) !important; }
  `,
})

// 刻度尺的位置是 MotionValue + 弹簧（rAF，假时钟），数字滚动是 Web Animations：每步先推进假时钟让弹簧落定，再 finishAnimations。
// 拖动的松手速度来自事件的 timeStamp（真实时间）：松手前在原地多发几次 pointermove 并等真实时间，速度衰减到 0，两边都是“放置”，可以 strict；
// 不停就松手的甩动，滑行距离由真实速度决定，只用 info。

const tape = (root: Locator): Locator => root.locator('.touch-none')
const slider = (root: Locator): Locator => root.getByRole('slider')
const shortcut = (root: Locator, name: string): Locator => root.getByRole('button', { name, exact: true })

async function settle({ page }: StepContext): Promise<void> {
  await advanceClock(page, 1200)
  await finishAnimations(page)
}

function clickOn(locate: (root: Locator) => Locator) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(locate(ctx.root))
    await settle(ctx)
  }
}

// 键盘：先聚焦隐藏的 range 输入（指针操作后焦点在 body），再依次按键。
function keys(...list: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    const input = slider(ctx.root)
    await input.waitFor({ state: 'attached' })
    await input.focus()
    for (const key of list) {
      await ctx.key(key)
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx)
  }
}

// 从刻度尺中心按下，分帧水平拖 dx 像素；pause 为真时松手前原地停住，让速度归零。
function dragBy(dx: number, options: { frames?: number, pause?: boolean } = {}) {
  const { frames = 10, pause = true } = options
  return async (ctx: StepContext): Promise<void> => {
    const { page } = ctx
    const box = await tape(ctx.root).boundingBox()
    if (!box)
      throw new Error('找不到刻度尺')
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(x + (dx * i) / frames, y)
      await advanceClock(page, 40)
    }
    if (pause) {
      for (let i = 0; i < 14; i++) {
        await page.mouse.move(x + dx, y)
        await page.waitForTimeout(20)
      }
    }
    await page.mouse.up()
    await settle(ctx)
  }
}

export default defineSteps([
  { name: 'rest' },
  { name: 'shortcut-20', run: clickOn(root => shortcut(root, '20%')) },
  { name: 'shortcut-15', run: clickOn(root => shortcut(root, '15%')) },
  { name: 'round-up', run: clickOn(root => shortcut(root, 'Round up')) },
  // 向右拖 = 百分比变小；Round up 的小数百分比被拖动取整。
  { name: 'drag-place', run: dragBy(96) },
  { name: 'keys-arrow', run: keys('ArrowRight', 'ArrowRight', 'ArrowRight') },
  { name: 'keys-end', run: keys('End') },
  // 拖过最大值：刻度尺橡皮筋式地越过终点，松手后弹回 30%。
  { name: 'drag-past-max', run: dragBy(-200, { frames: 20 }) },
  { name: 'keys-home', run: keys('Home') },
  { name: 'drag-past-zero', run: dragBy(200, { frames: 20 }) },
  { name: 'shortcut-18', run: clickOn(root => shortcut(root, '18%')) },
  { name: 'pay', run: clickOn(root => root.getByRole('button', { name: 'Place order' })) },
  // 付款之后改动小费，按钮变回 Place order。
  { name: 'pay-reset', run: clickOn(root => shortcut(root, '20%')) },
  // 甩动：滑行的距离由真实时间决定，两边不同，只记录。
  { name: 'flick', run: dragBy(-80, { frames: 4, pause: false }), check: 'info' },
])
