import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { LIGHT_FOCUS_RING_500 } from '../upstream-css.ts'

// 演示（整张卡片）比默认的 720×400 容器高。
// upstreamCss 里的聚焦环、图形颜色：a11y-adjustments.json 里记录的非文字对比度调整套到上游上，比较只看有意改动以外的部分。
export const options = defineStepOptions({
  box: { height: 800 },
  upstreamCss: `
    ${LIGHT_FOCUS_RING_500}
    .preview-surface .shadow-\\[inset_0_0_0_1px_rgb\\(0_0_0\\/0\\.06\\)\\] { --tw-shadow: inset 0 0 0 1px rgb(113 113 122) !important; }
    html:not(.dark) .preview-surface .text-zinc-400.shadow-\\[inset_0_0_0_1px_rgb\\(0_0_0\\/0\\.06\\)\\] { color: oklch(55.2% 0.016 285.938) !important; }
    html:not(.dark) .preview-surface .text-zinc-400.group-hover\\/chip\\:text-zinc-600 { color: oklch(55.2% 0.016 285.938) !important; }
  `,
})

// 步骤在同一个页面上依次执行，选中的座位会累积。
// 座位的颜色、数字是 CSS 过渡（真实时间），芯片和提示是 motion 的进出场动画（走 Web Animations），
// 每个步骤末尾 settle：推进假时钟、finishAnimations、再等一段真实时间。

const seat = (root: Locator, id: string): Locator => root.locator(`[data-seat="${id}"]`)
const chip = (root: Locator, id: string): Locator => root.getByRole('button', { name: `Remove ${id}` })
const proceed = (root: Locator): Locator => root.getByRole('button', { name: /Continue|Pick your seats/ })

async function settle({ page }: StepContext): Promise<void> {
  await advanceClock(page, 600)
  await finishAnimations(page)
  await page.waitForTimeout(400)
}

function clicks(ids: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    for (const id of ids) {
      await ctx.click(seat(ctx.root, id))
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx)
  }
}

// 从一个座位按下，沿着这一排拖到另一个座位后松手。
function paint(from: string, to: string) {
  return async (ctx: StepContext): Promise<void> => {
    // 演示在容器里垂直居中：选座后下方的提示、芯片换行会让整张卡片上下挪动，
    // 所以每一帧都重新量座位的位置，指针才不会落到座位之间的缝里。
    const at = async (id: string): Promise<{ x: number, y: number }> => {
      const box = await seat(ctx.root, id).boundingBox()
      if (!box)
        throw new Error(`找不到座位 ${id}`)
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }
    const start = await at(from)
    const end = await at(to)
    await ctx.page.mouse.move(start.x, start.y)
    await ctx.page.mouse.down()
    const frames = 10
    for (let i = 1; i <= frames; i++) {
      const row = await at(from)
      await ctx.page.mouse.move(start.x + ((end.x - start.x) * i) / frames, row.y)
      await advanceClock(ctx.page, 40)
    }
    await ctx.page.mouse.up()
    await settle(ctx)
  }
}

function keys(id: string, list: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    const el = seat(ctx.root, id)
    await el.waitFor()
    await el.focus()
    for (const key of list) {
      await ctx.key(key)
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx)
  }
}

async function removeAll(ctx: StepContext): Promise<void> {
  for (const id of ['A1', 'D1', 'D2', 'D3', 'G1', 'G6', 'G7', 'I4']) {
    await ctx.click(chip(ctx.root, id))
    await advanceClock(ctx.page, 100)
  }
  await settle(ctx)
}

export default defineSteps([
  { name: 'rest' },
  { name: 'hover-free', run: ({ root, hover }) => hover(seat(root, 'D3')), advance: 400 },
  { name: 'pick-one', run: clicks(['D3']) },
  { name: 'pick-two', run: clicks(['D4']) },
  // D1、D3 之间的 D2 没人会买：橙色圈和提示。
  { name: 'stranded', run: clicks(['D1']) },
  { name: 'unstrand', run: clicks(['D2']) },
  { name: 'paint-row', run: paint('F1', 'F3') },
  // 这一拖会超过 8 个座位：提示一句，不改选择。
  { name: 'limit-hit', run: paint('G1', 'G3') },
  // 从已选的座位按下是取消模式。
  { name: 'paint-back', run: paint('F3', 'F1') },
  // 拖过已售的座位会跳过它们。
  { name: 'paint-over-taken', run: paint('G6', 'G10') },
  { name: 'remove-chip', run: async (ctx) => {
    await ctx.click(chip(ctx.root, 'G8'))
    await settle(ctx)
  } },
  { name: 'toggle-off', run: clicks(['D4']) },
  { name: 'accessible-seat', run: clicks(['A1']) },
  { name: 'click-sold', run: clicks(['A5']) },
  { name: 'keys-arrow', run: keys('I5', ['ArrowLeft', 'Enter']) },
  // 已到 8 座上限：空格不会再选中，出现“会留下单座”的提示。
  { name: 'keys-space-at-limit', run: keys('I4', ['ArrowRight', 'Space']) },
  { name: 'keys-edge', run: keys('I5', ['ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight']) },
  { name: 'hover-continue', run: async (ctx) => {
    await ctx.hover(proceed(ctx.root))
    await settle(ctx)
  } },
  { name: 'clear-all', run: removeAll },
  { name: 'focus-ring', run: keys('F8', ['ArrowDown']) },
])
