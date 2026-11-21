import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 键盘比默认的 400px 容器高，上下被裁掉。
// upstreamCss：把 a11y-adjustments.json 里记录的 6 处对比度调整套到上游上，比较只看这些有意改动以外的部分。
export const options = defineStepOptions({
  box: { height: 600 },
  upstreamCss: `
    html:not(.dark) .preview-surface .font-normal.text-zinc-400 { color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface .font-normal.dark\\:text-zinc-500 { color: oklch(70.5% 0.015 286.067) !important; }
    html:not(.dark) .preview-surface .tabular-nums .text-zinc-400 { color: oklch(55.2% 0.016 285.938) !important; }
    html:not(.dark) .preview-surface .tabular-nums .text-zinc-300 { color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface .tabular-nums .dark\\:text-zinc-700 { color: oklch(55.2% 0.016 285.938) !important; }
    html:not(.dark) .preview-surface .bg-emerald-600 { background-color: oklch(50.8% 0.118 165.612) !important; }
  `,
})

// 数字的弹簧、金额缩放、抖动在 rAF 里（假时钟），数字进出场的透明度和模糊是 Web Animations，颜色是 CSS 过渡。
// 每一步先推进假时钟让弹簧落定，再 finishAnimations 结束进出场动画，之后才是确定状态。
// 抖动（拒绝输入）和 “Up to … per transfer” 提示有 1.8 秒的计时器，settle 的时间要短于它，提示还在时再截。

const pad = (root: Locator, name: string): Locator => root.getByRole('button', { name, exact: true })

function settle(ms = 900) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await finishAnimations(page)
  }
}

// 依次点按键（按钮名：数字、Decimal point、Delete），然后落定。
function tap(...names: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    for (const name of names) {
      await ctx.click(pad(ctx.root, name))
      await advanceClock(ctx.page, 120)
    }
    await settle()(ctx)
  }
}

// 键盘输入：焦点要在组件里（点过按键之后就在），按键冒泡到根元素。
function press(...keys: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    for (const name of keys) {
      await ctx.key(name)
      await advanceClock(ctx.page, 120)
    }
    await settle()(ctx)
  }
}

export default defineSteps([
  { name: 'rest' },
  { name: 'type-digits', run: tap('1', '2', '3', '4') },
  { name: 'decimal', run: tap('Decimal point', '5') },
  { name: 'keyboard-cents', run: press('6') },
  { name: 'cents-full-shake', run: press('7'), check: 'info' },
  { name: 'cents-full', run: settle() },
  { name: 'backspace-key', run: press('Backspace') },
  { name: 'comma-as-point', run: press('Backspace', 'Backspace', 'Backspace', ',') },
  { name: 'delete-button', run: tap('Delete') },
  { name: 'preset-50', run: ctx => ctx.click(ctx.root.getByRole('button', { name: '$50', exact: true })).then(() => settle()(ctx)) },
  { name: 'cap-hit', run: async (ctx) => {
    await ctx.click(ctx.root.getByRole('button', { name: '$100', exact: true }))
    await tap('9')(ctx)
    await ctx.click(pad(ctx.root, '9'))
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'cap-message', run: ctx => advanceClock(ctx.page, 200).then(() => finishAnimations(ctx.page)) },
  { name: 'cap-cleared', run: settle(2000) },
  { name: 'thousands', run: async (ctx) => {
    await ctx.click(ctx.root.getByRole('button', { name: '$20', exact: true }))
    await tap('0', '0')(ctx)
  } },
  { name: 'send', run: async (ctx) => {
    await ctx.click(ctx.root.getByRole('button', { name: /^Send/ }))
    await settle(600)(ctx)
  } },
  { name: 'sent-reset', run: settle(1800) },
  { name: 'send-empty-shake', run: async (ctx) => {
    await ctx.click(ctx.root.getByRole('button', { name: /Enter an amount/ }))
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'empty', run: settle() },
])
