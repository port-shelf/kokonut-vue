import type { Page } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { LIGHT_FOCUS_RING_500 } from '../upstream-css.ts'

// upstreamCss 里的聚焦环、图形颜色：a11y-adjustments.json 里记录的非文字对比度调整套到上游上，比较只看有意改动以外的部分。
export const options = defineStepOptions({
  upstreamCss: `
    ${LIGHT_FOCUS_RING_500}
    html:not(.dark) .preview-surface .focus-visible\\:bg-zinc-100:focus-visible { box-shadow: inset 0 0 0 2px oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface .focus-visible\\:bg-zinc-100:focus-visible { box-shadow: inset 0 0 0 2px oklch(70.5% 0.015 286.067) !important; }
  `,
})

// 条带 4 秒后自动收起（setTimeout，受假时钟控制）；悬停或焦点在面板里时不收。
// motion 的 opacity、transform 走 Web Animations（真实时间，不受假时钟控制），所以进出场之后要
// 再等一段真实时间，否则两边截到的是不同阶段；高度和文字滑动走 rAF，由假时钟推进。
const SETTLE = 600

// 截图前的 animations: 'disabled' 会直接取消或完成 Web Animations，但 motion 在动画结束的回调里才写最终样式，
// 回调晚于截图，上游会截到 opacity 还是 0 的面板。这里先自己完成动画，等回调跑完，再让假时钟走一小段。
async function settle(page: Page): Promise<void> {
  await page.waitForTimeout(SETTLE)
}

async function afterClick(ctx: StepContext, name: string | RegExp, exact = false): Promise<void> {
  await ctx.click(ctx.root.getByRole('button', { name, exact }))
  await advanceClock(ctx.page, 300)
  await settle(ctx.page)
  await finishAnimations(ctx.page)
}

async function leave({ page }: StepContext): Promise<void> {
  await page.mouse.move(5, 5)
  await settle(page)
}

async function typeNew({ root, click, type, page }: StepContext): Promise<void> {
  await click(root.getByLabel('New collection'))
  await type('Reading list')
  await advanceClock(page, 300)
  await settle(page)
  await finishAnimations(page)
}

async function pressAndSettle({ key, page }: StepContext, name: string): Promise<void> {
  await key(name)
  await settle(page)
}

async function clickOutside({ page }: StepContext): Promise<void> {
  await page.mouse.click(900, 600)
  await settle(page)
}

export default defineSteps([
  { name: 'rest' },
  { name: 'save-mid', run: ({ root, click }) => click(root.getByRole('button', { name: 'Save', exact: true })), advance: 80, check: 'info' },
  { name: 'saved-strip', run: leave, advance: 800 },
  { name: 'strip-auto-close', run: ({ page }) => settle(page), advance: 4000 },
  { name: 'closed-settled', run: ({ page }) => settle(page), advance: 600 },
  { name: 'unsave', run: ctx => afterClick(ctx, 'Saved', true), advance: 800 },
  { name: 'removed-auto-close', run: leave, advance: 2400 },
  { name: 'removed-settled', run: ({ page }) => settle(page), advance: 600 },
  { name: 'save-again', run: ctx => afterClick(ctx, 'Save', true), advance: 800 },
  { name: 'change-open', run: ctx => afterClick(ctx, 'Change'), advance: 1000 },
  { name: 'pick-other-mid', run: ({ root, click }) => click(root.getByRole('button', { name: /Tokyo 2027/ })), advance: 80, check: 'info' },
  { name: 'moved-strip', run: leave, advance: 800 },
  { name: 'change-again', run: ctx => afterClick(ctx, 'Change'), advance: 1000 },
  { name: 'type-new', run: typeNew, advance: 1000 },
  { name: 'create', run: ctx => pressAndSettle(ctx, 'Enter'), advance: 1000 },
  { name: 'escape', run: ctx => pressAndSettle(ctx, 'Escape'), advance: 800 },
  { name: 'escape-settled', run: ({ page }) => settle(page), advance: 600 },
  { name: 'reopen-strip', run: ctx => afterClick(ctx, 'Saved', true), advance: 800 },
  { name: 'outside-click', run: clickOutside, advance: 800 },
])
