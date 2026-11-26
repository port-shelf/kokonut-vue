import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示自己播放，不循环：ETA 从 12 分钟开始，每 700ms 减一分钟，快递员沿路线移动；减到 0 时变成 Delivered，
// 路线变绿，700 + 500ms 后收尾句淡入。演示里 Message 按钮在，点了什么也不发生。
// 起点取 ETA 第一次变成 11 的那一刻（第一次状态变化之后才有）：上游水合之前显示 12，不会被误判为就绪。
// ETA 每 700ms 换一次，换数字的动画 300ms：静止截图都选在换数字之后 350ms 左右。
const MINUTE = (n: number): string => `span.tabular-nums:text-is("${n}")`

const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const BLUE_600 = 'oklch(54.6% 0.245 262.881)'
const BLUE_400 = 'oklch(70.7% 0.165 254.624)'

export const options = defineStepOptions({
  box: { height: 520 },
  // upstreamCss：registry/a11y-adjustments.json 里 ai-order-status 的每一处改动，用同样的颜色套到上游上。
  upstreamCss: [
    // 卡片上方一行（商家、订单号、Live / Delivered）：亮色 zinc-500 → zinc-600
    `${L} div.h-8.text-zinc-500 { color: ${ZINC_600} !important; }`,
    // Message 的聚焦环（blue-500/50 → 亮色 blue-600、暗色 blue-400）
    `${L} button.focus-visible\\:ring-blue-500\\/50:focus-visible { --tw-ring-color: ${BLUE_600} !important; }`,
    `${D} button.focus-visible\\:ring-blue-500\\/50:focus-visible { --tw-ring-color: ${BLUE_400} !important; }`,
  ].join('\n'),
  syncStart: {
    ready: async ({ root }) => (await root.locator(MINUTE(11)).count()) > 0,
    // 3 秒后的 ETA 是 10 分钟，已经换完数字 400ms 左右。
    staticMs: 3200,
  },
})

const message = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'Message' })

// 每次推进 50ms 直到条件成立：步骤跟着状态走，不靠累计的时间。
async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 12_000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

// 等 ETA 变成 n 分钟，再推进到换数字的动画结束之后（下一次变化在 700ms 之后）。
async function atMinute(ctx: StepContext, n: number): Promise<void> {
  await advanceUntil(ctx, async () => (await ctx.root.locator(MINUTE(n)).count()) > 0, `${n} min`)
  await advanceClock(ctx.page, 350)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(300)
}

// 悬停、聚焦走 CSS 过渡（真实时间）：假时钟不动，演示停在原处。
async function settleCss(ctx: StepContext): Promise<void> {
  await ctx.page.waitForTimeout(500)
}

async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

// 聚焦环要在下一个步骤之前去掉，之后的截图才是“没有聚焦”的状态。
async function blurActive(ctx: StepContext): Promise<void> {
  await ctx.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}

async function expectFocusedText(ctx: StepContext): Promise<void> {
  const value = await ctx.page.evaluate(() => `${document.activeElement?.tagName}:${document.activeElement?.textContent?.trim()}`)
  if (value !== 'BUTTON:Message')
    throw new Error(`焦点应该在 Message 按钮，实际 ${value}（${ctx.side}）`)
}

async function expectState(ctx: StepContext, expected: string): Promise<void> {
  const value = await ctx.root.locator('[data-state]').first().getAttribute('data-state')
  if (value !== expected)
    throw new Error(`data-state 应该是 ${expected}，实际 ${value}（${ctx.side}）`)
}

export default defineSteps([
  // 10 分钟：路线上蓝色的进度、快递员的位置都在 42% 之后。
  { name: 'rest', run: async (ctx) => {
    await atMinute(ctx, 10)
    await expectState(ctx, 'on-the-way')
  } },
  { name: 'hover-message', run: async (ctx) => {
    await ctx.hover(message(ctx))
    await settleCss(ctx)
  } },
  { name: 'focus-message', run: async (ctx) => {
    await park(ctx)
    await message(ctx).focus()
    await ctx.key('Shift')
    await settleCss(ctx)
    await expectFocusedText(ctx)
  } },
  { name: 'tick-mid', run: async (ctx) => {
    await blurActive(ctx)
    await park(ctx)
    await advanceUntil(ctx, async () => (await ctx.root.locator(MINUTE(9)).count()) > 0, '9 min')
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'minute-9', run: async (ctx) => {
    await advanceClock(ctx.page, 250)
    await finishAnimations(ctx.page)
    await ctx.page.waitForTimeout(300)
  } },
  { name: 'minute-5', run: ctx => atMinute(ctx, 5) },
  { name: 'minute-1', run: ctx => atMinute(ctx, 1) },
  // 到 0：数字换成 Delivered，快递员淡出，终点变成对勾，路线变绿。
  { name: 'arriving', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await ctx.root.locator('[data-state="delivered"]').count()) > 0, 'delivered')
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'delivered', run: async (ctx) => {
    await advanceClock(ctx.page, 1500)
    await finishAnimations(ctx.page)
    await ctx.page.waitForTimeout(700)
    await advanceClock(ctx.page, 300)
    await expectState(ctx, 'delivered')
  } },
  { name: 'hover-message-delivered', run: async (ctx) => {
    await ctx.hover(message(ctx))
    await settleCss(ctx)
  } },
  { name: 'focus-message-delivered', run: async (ctx) => {
    await park(ctx)
    await message(ctx).focus()
    await ctx.key('Shift')
    await settleCss(ctx)
    await expectFocusedText(ctx)
  } },
  // Message 在演示里什么也不做：点击之后画面不变。
  { name: 'click-message', run: async (ctx) => {
    await blurActive(ctx)
    await ctx.click(message(ctx))
    await park(ctx)
    await advanceClock(ctx.page, 300)
    await settleCss(ctx)
    await expectState(ctx, 'delivered')
  } },
])
