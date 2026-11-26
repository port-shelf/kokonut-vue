import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示不会自己动：静止的草稿，点 Send 后 5 秒撤销窗口（环在 5s 内线性走完，数字每秒换一次），到点后 sending，随即 sent（终点，不会回到草稿）。
// 撤销和发出去互斥吗：不互斥——Undo 回到草稿，可以再发一次；所以先走 Undo，再走到 sent，不需要 fresh。
const EXTRA = ' See you there.'

// upstreamCss：registry/a11y-adjustments.json 里 ai-send 的每一处改动，用同样的颜色套到上游上。
const ZINC_400 = 'oklch(70.5% 0.015 286.067)'
const ZINC_500 = 'oklch(55.2% 0.016 285.938)'
const BLUE_500 = 'oklch(62.3% 0.214 259.815)'
const BLUE_600 = 'oklch(54.6% 0.245 262.881)'
const BLUE_700 = 'oklch(48.8% 0.243 264.376)'
const BLUE_800 = 'oklch(42.4% 0.199 265.638)'
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'

export const options = defineStepOptions({
  box: { height: 560 },
  upstreamCss: [
    // 收件人邮箱
    `${L} dd span.text-zinc-400 { color: ${ZINC_500} !important; }`,
    `${D} dd span.dark\\:text-zinc-500 { color: ${ZINC_400} !important; }`,
    // 暗色 Send 的底色 blue-500 → 600，悬停 600 → 700，按下 700 → 800
    `${D} button.dark\\:bg-blue-500:not(:hover):not(:active) { background-color: ${BLUE_600} !important; }`,
    `${D} button.dark\\:bg-blue-500:hover:not(:active) { background-color: ${BLUE_700} !important; }`,
    `${D} button.dark\\:bg-blue-500:active { background-color: ${BLUE_800} !important; }`,
    // 聚焦环：Send（blue-500/50 → 亮色 blue-600、暗色 blue-500）、Undo（blue-500/40 同样）
    `${L} button.focus-visible\\:ring-blue-500\\/50:focus-visible, ${L} button.focus-visible\\:ring-blue-500\\/40:focus-visible { --tw-ring-color: ${BLUE_600} !important; }`,
    `${D} button.focus-visible\\:ring-blue-500\\/50:focus-visible, ${D} button.focus-visible\\:ring-blue-500\\/40:focus-visible { --tw-ring-color: ${BLUE_500} !important; }`,
    // 撤销窗口里变淡的正文
    `.preview-surface textarea.opacity-50 { opacity: 0.7 !important; }`,
  ].join('\n'),
})

const sendButton = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'Send', exact: true })
const undoButton = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'Undo', exact: true })
const textarea = (ctx: StepContext) => ctx.root.getByRole('textbox')
const stateIs = (ctx: StepContext, state: string) => ctx.root.locator(`[data-state="${state}"]`)

// 进出场、模糊、高度都是有终点的动画：推进假时钟，结束有限动画，height 在假时钟下有时停在中途，所以多等真实时间。
// 只在没有定时器要走的静止态（draft、sent）用；pending 里不能 finishAnimations（环是 5 秒的线性动画）。
async function settle(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 600)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(500)
  await advanceClock(ctx.page, 300)
}

async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

// 聚焦后按一下 Shift，focus-visible 才会出现。
async function focusVisible(ctx: StepContext, target: ReturnType<typeof sendButton>): Promise<void> {
  await park(ctx)
  await target.focus()
  await ctx.key('Shift')
  await settle(ctx)
}

async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 8000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

async function activeLabel(ctx: StepContext): Promise<string> {
  return ctx.page.evaluate(() => document.activeElement?.textContent?.trim() || document.activeElement?.tagName || '')
}

async function expectActive(ctx: StepContext, text: string): Promise<void> {
  const value = await activeLabel(ctx)
  if (!value.includes(text))
    throw new Error(`焦点应该在 “${text}”，实际 “${value}”（${ctx.side}）`)
}

export default defineSteps([
  { name: 'rest', run: settle },
  { name: 'hover-send', run: async (ctx) => {
    await ctx.hover(sendButton(ctx))
    await settle(ctx)
  } },
  { name: 'focus-send', run: ctx => focusVisible(ctx, sendButton(ctx)) },
  // 点进文本框，光标在末尾，打几个字：正文跟着变（草稿里的 edited）。
  { name: 'type-body', run: async (ctx) => {
    await park(ctx)
    await textarea(ctx).focus()
    await textarea(ctx).evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(el.value.length, el.value.length))
    await ctx.page.keyboard.type(EXTRA)
    await settle(ctx)
  } },
  // 点 Send：按钮变成 Sending 加环和数字 5，Undo 从右边滑入，文本框变淡且只读。
  { name: 'send-click', run: async (ctx) => {
    await ctx.click(sendButton(ctx))
    await park(ctx)
    await advanceClock(ctx.page, 400)
  }, check: 'info' },
  // 倒数到 4：数字换了，环走了一段；动画走在中途，信息帧。
  { name: 'countdown-4', run: async (ctx) => {
    await advanceClock(ctx.page, 1000)
  }, check: 'info' },
  { name: 'hover-undo', run: async (ctx) => {
    await ctx.hover(undoButton(ctx))
    await advanceClock(ctx.page, 300)
  }, check: 'info' },
  // 键盘聚焦 Undo（环还在走，信息帧）；读它的聚焦环像素。
  { name: 'focus-undo', run: async (ctx) => {
    await park(ctx)
    await undoButton(ctx).focus()
    await ctx.key('Shift')
    await advanceClock(ctx.page, 300)
  }, check: 'info' },
  // 点 Undo：回到草稿，焦点回到 Send 按钮（rAF 里聚焦）；正文保留了刚才打的字。
  { name: 'undo-click', run: async (ctx) => {
    await ctx.click(undoButton(ctx))
    await park(ctx)
    await advanceUntil(ctx, async () => (await stateIs(ctx, 'draft').count()) > 0, 'data-state=draft')
    await settle(ctx)
    await expectActive(ctx, 'Send')
  } },
  // 键盘再发一次：Enter 触发 Send，等到 sent。
  { name: 'key-send-pending', run: async (ctx) => {
    await ctx.key('Enter')
    await advanceClock(ctx.page, 2500)
  }, check: 'info' },
  { name: 'sent', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await stateIs(ctx, 'sent').count()) > 0, 'data-state=sent')
    await settle(ctx)
  } },
])
