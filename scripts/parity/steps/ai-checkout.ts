import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示不会自己开始：先调数量，再点 Pay；演示的 onPay 等 1500ms 返回订单号，对勾画完停 900ms，再折成收据。
// 上游线上演示不传 checkout，错误路径（onPay 抛错）演示里走不到，所以没有步骤（错误文字的调整也没有 upstreamCss，演示里不渲染）。
// upstreamCss：registry/a11y-adjustments.json 里 ai-checkout 的每一处改动，用同样的颜色套到上游上。
const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const EMERALD_600 = 'oklch(59.6% 0.145 163.225)'
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'

export const options = defineStepOptions({
  box: { height: 560 },
  upstreamCss: [
    // 文字：卡片上方的 “Secure checkout” 行、送达说明
    `${L} div.h-8.items-center { color: ${ZINC_600} !important; }`,
    `${L} span.truncate.sm\\:inline { color: ${ZINC_600} !important; }`,
    `${D} span.truncate.sm\\:inline { color: ${ZINC_400} !important; }`,
    // 聚焦环：加减按钮（亮暗）、Pay 按钮（只改亮色）
    `${L} button.focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_500} !important; }`,
    `${D} button.focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_400} !important; }`,
    `${L} button.focus-visible\\:ring-zinc-400\\/60:focus-visible { --tw-ring-color: ${ZINC_500} !important; }`,
    // 付款完成的绿色按钮（暗色）
    `${D} button.dark\\:bg-emerald-500 { background-color: ${EMERALD_600} !important; }`,
  ].join('\n'),
})

const pay = (ctx: StepContext) => ctx.root.getByRole('button', { name: /^Pay \$/ })
const fewer = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'One fewer' })
const more = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'One more' })

// 进出场、滚动数字、高度都是 motion 的 JS 动画（rAF）：推进假时钟，再 finish 有终点的 Web Animations，等真实时间。
async function settle(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 800)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(500)
  await advanceClock(ctx.page, 300)
}

async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

// 聚焦后按一下 Shift，focus-visible 才会出现。
async function focusVisible(ctx: StepContext, target: ReturnType<typeof pay>): Promise<void> {
  await park(ctx)
  await target.focus()
  await ctx.key('Shift')
  await settle(ctx)
}

async function expectQuantity(ctx: StepContext, n: number): Promise<void> {
  const text = await ctx.root.locator('dl').first().locator('dd').first().textContent()
  const subtotal = `$${(19 * n).toFixed(2)}`
  if (text?.trim() !== subtotal)
    throw new Error(`数量应该是 ${n}（小计 ${subtotal}），实际 ${text}（${ctx.side}）`)
}

async function clickTimes(ctx: StepContext, target: ReturnType<typeof pay>, times: number): Promise<void> {
  for (let i = 0; i < times; i++) {
    await ctx.click(target)
    await advanceClock(ctx.page, 400)
  }
}

export default defineSteps([
  { name: 'rest', run: settle },
  { name: 'hover-fewer', run: async (ctx) => {
    await ctx.hover(fewer(ctx))
    await settle(ctx)
  } },
  { name: 'focus-fewer', run: ctx => focusVisible(ctx, fewer(ctx)) },
  { name: 'hover-more', run: async (ctx) => {
    await ctx.hover(more(ctx))
    await settle(ctx)
  } },
  { name: 'focus-more', run: ctx => focusVisible(ctx, more(ctx)) },
  { name: 'hover-pay', run: async (ctx) => {
    await ctx.hover(pay(ctx))
    await settle(ctx)
  } },
  { name: 'focus-pay', run: ctx => focusVisible(ctx, pay(ctx)) },

  // 加一份：第三个袋子滑出、价格往上滚。
  { name: 'more-mid', run: async (ctx) => {
    await ctx.click(more(ctx))
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'more-to-3', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
    await expectQuantity(ctx, 3)
  } },
  // 加到上限 6：加号禁用。
  { name: 'more-to-max', run: async (ctx) => {
    await clickTimes(ctx, more(ctx), 3)
    await park(ctx)
    await settle(ctx)
    await expectQuantity(ctx, 6)
  } },
  // 减到 1：袋子收回，减号禁用，价格往下滚。
  { name: 'fewer-mid', run: async (ctx) => {
    await ctx.click(fewer(ctx))
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'fewer-to-1', run: async (ctx) => {
    await clickTimes(ctx, fewer(ctx), 4)
    await park(ctx)
    await settle(ctx)
    await expectQuantity(ctx, 1)
  } },
  { name: 'more-to-2', run: async (ctx) => {
    await ctx.click(more(ctx))
    await park(ctx)
    await settle(ctx)
    await expectQuantity(ctx, 2)
  } },

  // 点 Pay：按钮折成圆环，演示的 onPay 等 1500ms。
  { name: 'pay-mid', run: async (ctx) => {
    await ctx.click(pay(ctx))
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'paying', run: async (ctx) => {
    await park(ctx)
    await advanceClock(ctx.page, 700)
  } },
  // 1500ms 返回：按钮变绿，对勾画出来，停 900ms 再折。
  { name: 'paid-check', run: async (ctx) => {
    await advanceClock(ctx.page, 700)
    await finishAnimations(ctx.page)
    await advanceClock(ctx.page, 300)
  } },
  { name: 'receipt-mid', run: async (ctx) => {
    await advanceClock(ctx.page, 500)
  }, check: 'info' },
  { name: 'receipt', run: async (ctx) => {
    await settle(ctx)
    await settle(ctx)
  } },
])
