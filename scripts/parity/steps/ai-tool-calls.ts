import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示自己播放，不循环：挂载后 1300ms 第二个调用出现，再 900ms 第三个出现，再 1200ms 全部结束，650ms 后折叠并显示回答。
// 起点取第二行出现的那一刻（第一次状态变化之后才有第二个 li）：假时钟在加载期间暂停，推进到这一刻对两边都是 t=0。
// upstreamCss：registry/a11y-adjustments.json 里 ai-tool-calls 的每一处改动，用同样的颜色套到上游上。
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'

export const options = defineStepOptions({
  box: { height: 400 },
  upstreamCss: [
    // 文字：详情、计时、总用时（等宽小字）
    `${L} span.font-mono.text-zinc-400 { color: ${ZINC_500} !important; }`,
    `${D} span.font-mono.dark\\:text-zinc-500 { color: ${ZINC_400} !important; }`,
    // 展开箭头（图形，只改亮色）
    `${L} button svg.text-zinc-400 { color: ${ZINC_500} !important; }`,
    // 摘要按钮的聚焦环
    `${L} button.focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_500} !important; }`,
    `${D} button.focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_400} !important; }`,
  ].join('\n'),
  syncStart: {
    ready: async ({ root }) => (await root.locator('li').count()) >= 2,
    // 静止截图从挂载起算：3000ms 是第三个调用在跑；折叠在 4050，取回答落定之后。
    staticMs: 20000,
  },
})

const header = (ctx: StepContext) => ctx.root.locator('button[aria-controls]')
const rows = (ctx: StepContext) => ctx.root.locator('li')
const answer = (ctx: StepContext) => ctx.root.getByText(/^Memmo Alfama has/)

// 每次推进 50ms 直到条件成立：步骤跟着状态走，不靠累计的时间。
async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 12_000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

// 调用还在跑：只推进 350ms（进场 0.3s），不跨过下一次状态变化。
async function settleRunning(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 350)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(300)
}

// 折叠、展开、回答的高度、透明度、blur 是 JS 动画（rAF），finishAnimations 结束不了，要推进假时钟。
async function settle(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 600)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(500)
  await advanceClock(ctx.page, 300)
}

// 指针停到演示容器里的空白处。
async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

// 聚焦后按一下 Shift，focus-visible 才会出现。
async function focusHeader(ctx: StepContext): Promise<void> {
  await park(ctx)
  await header(ctx).focus()
  await ctx.key('Shift')
  await settle(ctx)
}

async function expectExpanded(ctx: StepContext, expected: boolean): Promise<void> {
  const value = await header(ctx).getAttribute('aria-expanded')
  if (value !== String(expected))
    throw new Error(`aria-expanded 应该是 ${expected}，实际 ${value}（${ctx.side}）`)
}

async function expectActive(ctx: StepContext, expected: string): Promise<void> {
  const value = await ctx.page.evaluate(() => document.activeElement?.tagName ?? null)
  if (value !== expected)
    throw new Error(`焦点应该在 ${expected}，实际 ${value}（${ctx.side}）`)
}

export default defineSteps([
  // 第二个调用刚出现：第一行已完成（结果 8 results），第二行在计时。
  { name: 'row-two-running', run: settleRunning },
  { name: 'row-three-entering', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await rows(ctx).count()) >= 3, '第三行')
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'row-three-running', run: settleRunning },
  // 全部结束：折叠成一行，列表收起，回答出现。
  { name: 'folding', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await answer(ctx).count()) > 0, '回答')
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'folded-answer', run: async (ctx) => {
    await settle(ctx)
    await expectExpanded(ctx, false)
  } },
  { name: 'hover-summary', run: async (ctx) => {
    await ctx.hover(header(ctx))
    await settle(ctx)
  } },
  { name: 'focus-summary', run: focusHeader },
  { name: 'expand-list', run: async (ctx) => {
    await ctx.click(header(ctx))
    await park(ctx)
    await settle(ctx)
    await expectExpanded(ctx, true)
  } },
  { name: 'collapse-list', run: async (ctx) => {
    await ctx.click(header(ctx))
    await park(ctx)
    await settle(ctx)
    await expectExpanded(ctx, false)
  } },
  // 键盘：聚焦摘要按钮，Enter 展开，Space 收起。
  { name: 'key-expand', run: async (ctx) => {
    await focusHeader(ctx)
    await ctx.key('Enter')
    await settle(ctx)
    await expectExpanded(ctx, true)
    await expectActive(ctx, 'BUTTON')
  } },
  { name: 'key-collapse', run: async (ctx) => {
    await ctx.key('Space')
    await settle(ctx)
    await expectExpanded(ctx, false)
  } },
])
