import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示（整张卡片）比默认的 720×400 容器高。
// upstreamCss：把 a11y-adjustments.json 里记录的 6 处对比度调整套到上游上，比较只看这些有意改动以外的部分。
export const options = defineStepOptions({
  box: { height: 740 },
  upstreamCss: `
    html:not(.dark) .preview-surface .text-emerald-600 { color: oklch(50.8% 0.118 165.612) !important; }
    html:not(.dark) .preview-surface .text-zinc-500.hover\\:text-zinc-800:not(:hover) { color: oklch(44.2% 0.017 285.786) !important; }
    html:not(.dark) .preview-surface .text-zinc-400.tabular-nums { color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface .dark\\:text-zinc-500.tabular-nums { color: oklch(70.5% 0.015 286.067) !important; }
    html:not(.dark) .preview-surface .bg-sky-600 { background-color: oklch(50% 0.134 242.749) !important; }
    html:not(.dark) .preview-surface .bg-emerald-600 { background-color: oklch(50.8% 0.118 165.612) !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态会累积。
// 卡片里的弹簧、滑动高亮、文字进出场都是 motion 动画：每个步骤末尾 settle。
// 轨道从 9am（540 分钟）开始，每分钟 0.8px。

const FROM = 540
const rail = (root: Locator): Locator => root.locator('.touch-none')
const meeting = (root: Locator): Locator => root.getByRole('button', { name: /Arrow keys move it/ })
const confirm = (root: Locator): Locator => root.getByRole('button', { name: /^(Confirm|Booked)/ })
const length = (root: Locator, label: string): Locator => root.getByRole('button', { name: label, exact: true })
const dayButton = (root: Locator, label: RegExp): Locator => root.getByRole('button', { name: label })

async function settle({ page }: StepContext): Promise<void> {
  await advanceClock(page, 600)
  await finishAnimations(page)
  await page.waitForTimeout(400)
}

// 轨道上某个时刻（分钟）对应的坐标；卡片不会上下挪动，但每次都重新量。
async function at(ctx: StepContext, minute: number): Promise<{ x: number, y: number }> {
  const box = await rail(ctx.root).boundingBox()
  if (!box)
    throw new Error('找不到轨道')
  return { x: box.x + box.width / 2, y: box.y + (minute - FROM) * 0.8 }
}

function hoverAt(minute: number) {
  return async (ctx: StepContext): Promise<void> => {
    const p = await at(ctx, minute)
    await ctx.page.mouse.move(p.x, p.y)
    await advanceClock(ctx.page, 100)
    await settle(ctx)
  }
}

function clickAt(minute: number) {
  return async (ctx: StepContext): Promise<void> => {
    const p = await at(ctx, minute)
    await ctx.page.mouse.move(p.x, p.y)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
    await advanceClock(ctx.page, 100)
    await settle(ctx)
  }
}

// 从 fromMinute 按下，分帧拖到 toMinute 后松手。
function dragTo(fromMinute: number, toMinute: number) {
  return async (ctx: StepContext): Promise<void> => {
    const start = await at(ctx, fromMinute)
    const end = await at(ctx, toMinute)
    await ctx.page.mouse.move(start.x, start.y)
    await ctx.page.mouse.down()
    const frames = 10
    for (let i = 1; i <= frames; i++) {
      await ctx.page.mouse.move(start.x, start.y + ((end.y - start.y) * i) / frames)
      await advanceClock(ctx.page, 40)
    }
    await ctx.page.mouse.up()
    await settle(ctx)
  }
}

function clickOn(locate: (root: Locator) => Locator) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(locate(ctx.root))
    await advanceClock(ctx.page, 100)
    await settle(ctx)
  }
}

function keys(list: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    // 指针操作后焦点留在 body，要先聚焦会议块，方向键才有效。
    await meeting(ctx.root).focus()
    for (const key of list) {
      await ctx.key(key)
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx)
  }
}

export default defineSteps([
  { name: 'rest' },
  // 空闲处悬停：虚线的预览框。
  { name: 'hover-ghost', run: hoverAt(630) },
  { name: 'place', run: clickAt(630) },
  // 从会议块上按下拖到下一个空档，会跳过 12:00 的占用。
  { name: 'drag-hop', run: dragTo(645, 840) },
  { name: 'keys-arrow', run: keys(['ArrowUp']) },
  { name: 'keys-end', run: keys(['End']) },
  { name: 'keys-home', run: keys(['Home']) },
  { name: 'length-60', run: clickOn(root => length(root, '1 hr')) },
  // 90 分钟放不进当前空档，会移到最近的空档；周三这时已满（Full，按钮禁用）。
  { name: 'length-90', run: clickOn(root => length(root, '1.5 hr')) },
  { name: 'day-switch', run: clickOn(root => dayButton(root, /^Tue/)) },
  { name: 'place-day', run: clickAt(870) },
  { name: 'length-back', run: clickOn(root => length(root, '30 min')) },
  { name: 'confirm', run: clickOn(confirm) },
  // 订好之后再点别处，会议块变回蓝色。
  { name: 'replace-after-book', run: clickAt(720) },
  // 换到 Fri：换天会清掉已放的会议。
  { name: 'day-clear', run: clickOn(root => dayButton(root, /^Fri/)) },
  // 键盘进入：焦点到轨道上的按钮，回车把会议放进第一个空档。
  { name: 'keys-first-gap', run: async (ctx) => {
    const button = ctx.root.getByRole('button', { name: /no time picked/ })
    await button.focus()
    await ctx.key('Enter')
    await advanceClock(ctx.page, 100)
    await settle(ctx)
  } },
])
