import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示（整张卡片）比默认的 720×400 容器高。
// upstreamCss：把 a11y-adjustments.json 里记录的 6 处对比度调整套到上游上，比较只看这些有意改动以外的部分。
export const options = defineStepOptions({
  box: { height: 520 },
  upstreamCss: `
    html:not(.dark) .preview-surface .text-\\[11px\\].text-zinc-400 { color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface .text-\\[11px\\].dark\\:text-zinc-500 { color: oklch(70.5% 0.015 286.067) !important; }
    html:not(.dark) .preview-surface .text-\\[10px\\].text-zinc-400 { color: oklch(44.2% 0.017 285.786) !important; }
    html.dark .preview-surface .text-\\[10px\\].dark\\:text-zinc-500 { color: oklch(70.5% 0.015 286.067) !important; }
    html:not(.dark) .preview-surface .text-\\[10px\\].text-emerald-600 { color: oklch(50.8% 0.118 165.612) !important; }
    html.dark .preview-surface .text-\\[10px\\].dark\\:text-zinc-900\\/60 { color: color-mix(in oklab, oklch(21% 0.006 285.885) 65%, transparent) !important; }
    html:not(.dark) .preview-surface .text-orange-600 { color: oklch(55.3% 0.195 38.402) !important; }
    html:not(.dark) .preview-surface .bg-emerald-600 { background-color: oklch(50.8% 0.118 165.612) !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态会累积（演示固定在 2026 年 11 月：11 日、22 日已售罄，12 月是 4、16、27、28 日）。
// 药丸、月份切换、提示都是 motion 的进出场动画（走 Web Animations），药丸的伸缩是弹簧；
// 每个步骤末尾 settle：推进假时钟、finishAnimations、再等一段真实时间。
// 提示的 2.6 秒消失计时器走假时钟，settle 只推进 600ms，所以提示都还在。

const day = (root: Locator, label: string): Locator => root.getByRole('button', { name: new RegExp(`(?:^|, )${label},`) })
const month = (root: Locator, name: 'Previous month' | 'Next month'): Locator => root.getByRole('button', { name })
const reserve = (root: Locator): Locator => root.getByRole('button', { name: /^(Reserve|Reserved)$/ })

async function settle({ page }: StepContext): Promise<void> {
  await advanceClock(page, 600)
  await finishAnimations(page)
  await page.waitForTimeout(400)
}

function clicks(...labels: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    for (const label of labels) {
      await ctx.click(day(ctx.root, label))
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx)
  }
}

// 从一天按下，拖到另一天；release 为 false 时不松手（下一步再松）。
function drag(from: string, to: string, release = true) {
  return async (ctx: StepContext): Promise<void> => {
    const at = async (label: string): Promise<{ x: number, y: number }> => {
      const box = await day(ctx.root, label).boundingBox()
      if (!box)
        throw new Error(`找不到 ${label}`)
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }
    const start = await at(from)
    const end = await at(to)
    await ctx.page.mouse.move(start.x, start.y)
    await ctx.page.mouse.down()
    const frames = 10
    for (let i = 1; i <= frames; i++) {
      await ctx.page.mouse.move(start.x + ((end.x - start.x) * i) / frames, start.y + ((end.y - start.y) * i) / frames)
      await advanceClock(ctx.page, 40)
    }
    if (release)
      await ctx.page.mouse.up()
    await settle(ctx)
  }
}

async function release(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.up()
  await settle(ctx)
}

function keys(label: string, list: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    const el = day(ctx.root, label)
    await el.waitFor()
    await el.focus()
    for (const key of list) {
      await ctx.key(key)
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx)
  }
}

function press(name: 'Previous month' | 'Next month') {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(month(ctx.root, name))
    await settle(ctx)
  }
}

export default defineSteps([
  { name: 'rest' },
  { name: 'hover-day', run: ({ root, hover }) => hover(day(root, 'Nov 18')), advance: 400 },
  { name: 'pick-check-in', run: clicks('Nov 5') },
  // 选了入住日之后，鼠标移到更晚的日子上：淡色药丸和带圈的退房日。
  { name: 'hover-check-out', run: async (ctx) => {
    await ctx.hover(day(ctx.root, 'Nov 8'))
    await settle(ctx)
  } },
  { name: 'pick-check-out', run: clicks('Nov 8') },
  { name: 'reserve', run: async (ctx) => {
    await ctx.click(reserve(ctx.root))
    await settle(ctx)
  } },
  // 预订之后再点一个日子：重新开始，按钮回到 Reserve。
  { name: 'restart', run: clicks('Nov 17') },
  // 相邻的一晚：不够 2 晚，自动补一晚。
  { name: 'min-nights', run: clicks('Nov 18') },
  { name: 'click-sold-out', run: clicks('Nov 11') },
  // 越过已售罄的 11 日：只能住到 11 日退房。
  { name: 'stop-at-sold-out', run: clicks('Nov 9', 'Nov 14') },
  { name: 'min-and-sold-out', run: clicks('Nov 10', 'Nov 11') },
  // 先订好一段，下面的拖动才是从一个新日子开始（有未完成的入住日时，按在更晚的日子上不会重新开始）。
  { name: 'pick-short-stay', run: clicks('Nov 4', 'Nov 6') },
  // 拖过两周：一条药丸分成两段，中间换行。
  { name: 'drag-preview', run: drag('Nov 12', 'Nov 21', false) },
  { name: 'drag-release', run: release },
  { name: 'next-month', run: press('Next month') },
  // 12 月 5 到 15 日：三行。
  { name: 'drag-three-rows', run: drag('Dec 5', 'Dec 15') },
  { name: 'prev-month', run: press('Previous month') },
  { name: 'keys-pick', run: keys('Nov 2', ['Enter', 'ArrowDown', 'ArrowRight', 'Enter']) },
  // 11 月 30 日再按右键：翻到下个月，落在 12 月 1 日上。
  { name: 'keys-next-month', run: keys('Nov 30', ['ArrowRight']) },
  { name: 'keys-prev-month', run: keys('Dec 1', ['ArrowUp']) },
])
