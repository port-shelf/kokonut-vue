import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// upstreamCss：把 a11y-adjustments.json 里记录的 4 处对比度调整套到上游上，比较只看这些有意改动以外的部分。
export const options = defineStepOptions({
  upstreamCss: `
    html:not(.dark) .preview-surface .text-\\[15px\\].text-zinc-400 { color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface .text-\\[15px\\].dark\\:text-zinc-500 { color: oklch(70.5% 0.015 286.067) !important; }
    html:not(.dark) .preview-surface .placeholder\\:text-zinc-400::placeholder { color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface .dark\\:placeholder\\:text-zinc-500::placeholder { color: oklch(70.5% 0.015 286.067) !important; }
    html:not(.dark) .preview-surface .text-zinc-300.transition-opacity { color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface .dark\\:text-zinc-700.transition-opacity { color: oklch(70.5% 0.015 286.067) !important; }
    html:not(.dark) .preview-surface .bg-emerald-600 { background-color: oklch(50.8% 0.118 165.612) !important; }
  `,
})

// 只输入上游演示用的 4242… 和公开的测试卡号：Visa 4242 4242 4242 4242、校验位不对的 …4241、Amex 3782 822463 10005。

// 弹簧、抖动、计时器走假时钟，进出场动画是 Web Animations，颜色是 CSS 过渡：推进之后 finishAnimations 再截。
function settle(ms = 900) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await finishAnimations(page)
  }
}

const number = (root: Locator): Locator => root.getByRole('textbox', { name: 'Card', exact: true })
const cvc = (root: Locator): Locator => root.getByRole('textbox', { name: 'Security code' })

// 逐字输入，每个字符之间推进一点假时钟，让收起、聚焦跳转的 rAF 能跑。
function typed(text: string) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.type(text, 60)
    await settle()(ctx)
  }
}

function presses(name: string, times: number) {
  return async (ctx: StepContext): Promise<void> => {
    for (let i = 0; i < times; i++) {
      await ctx.key(name)
      await advanceClock(ctx.page, 60)
    }
    await settle()(ctx)
  }
}

export default defineSteps([
  { name: 'rest' },
  { name: 'focus-number', run: async (ctx) => {
    await ctx.click(number(ctx.root))
    await settle()(ctx)
  } },
  { name: 'visa-brand', run: typed('4242') },
  // 输完 16 位：号码滑走只剩末四位，焦点跳到有效期。
  { name: 'number-collapsed', run: typed('424242424242') },
  { name: 'expiry-to-cvc', run: typed('1230') },
  { name: 'cvc-ready', run: typed('123') },
  { name: 'pay-processing', run: async (ctx) => {
    await ctx.click(ctx.root.getByRole('button', { name: /^Pay/ }))
    await advanceClock(ctx.page, 300)
  }, check: 'info' },
  { name: 'paid', run: settle(1000) },
  { name: 'reset', run: settle(2600) },

  { name: 'bad-luhn-shake', run: async (ctx) => {
    await ctx.click(number(ctx.root))
    await ctx.type('4242424242424241', 20)
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'bad-luhn', run: settle() },
  { name: 'luhn-fixed', run: async (ctx) => {
    await ctx.key('Backspace')
    await advanceClock(ctx.page, 60)
    await typed('2')(ctx)
  } },
  { name: 'bad-month', run: typed('1399') },
  { name: 'month-cleared', run: presses('Backspace', 4) },
  { name: 'expired', run: typed('0120') },
  { name: 'expiry-fixed', run: async (ctx) => {
    await presses('Backspace', 4)(ctx)
    await typed('1230')(ctx)
  } },
  { name: 'cvc-empty-back', run: presses('Backspace', 1) },
  { name: 'arrow-left-to-number', run: async (ctx) => {
    await ctx.key('Home')
    await presses('ArrowLeft', 1)(ctx)
  } },

  // 号码退回编辑后删光，换成 Amex：4-6-5 分组，安全码 4 位在正面。
  { name: 'amex', run: async (ctx) => {
    await presses('Backspace', 20)(ctx)
    await typed('378282246310005')(ctx)
  } },
  { name: 'amex-cvc', run: async (ctx) => {
    await ctx.click(cvc(ctx.root))
    await settle()(ctx)
  } },

  // 填入测试卡：自己一位位打出来，打完号码停一下，再打有效期和安全码。
  { name: 'test-card-typing', run: async (ctx) => {
    await ctx.click(ctx.root.getByRole('button', { name: 'Use test card', exact: true }))
    await advanceClock(ctx.page, 500)
  }, check: 'info' },
  { name: 'test-card-done', run: settle(2500) },
  { name: 'enter-pays', run: async (ctx) => {
    await ctx.click(cvc(ctx.root))
    await ctx.key('Enter')
    await advanceClock(ctx.page, 100)
    // 上游的 React 在输入框被卸载时不触发 onBlur，复位后 focus 还停在 cvc（背面图标、聚焦环残留）；
    // Vue 里卸载聚焦的元素会触发 blur。先点卡片内边距把焦点移走，让复位后的状态两边一致。
    const card = await ctx.root.getByText('Card', { exact: true }).locator('xpath=ancestor::div[contains(@class,"rounded-3xl")][1]').boundingBox()
    if (card)
      await ctx.page.mouse.click(card.x + 6, card.y + 6)
    await settle(1300)(ctx)
  } },
  { name: 'enter-reset', run: settle(2600) },
])
