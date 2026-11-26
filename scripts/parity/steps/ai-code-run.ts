import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示自己播放：6 行可执行代码（空行跳过）每行 320ms，第 5 行（print 的前一行）之后输出出现，最后一行跑完 1920ms 变成 done，
// 图表的条逐个长出，回答延迟 0.7s 淡入。Run again 在 done 之后可用，重新播放。
// 起点取第一次状态变化之后：未跑到的行变淡（opacity-55），第一次 tick 后从 5 行变成 4 行；上游水合之前是 5 行，所以不会被误判为就绪。
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const BLUE_600 = 'oklch(54.6% 0.245 262.881)'
const BLUE_400 = 'oklch(70.7% 0.165 254.624)'
// 还没跑到的行（播放中的临时进度状态，保持上游的 opacity-55，用户 2026-11-24 确认）。
const DIMMED = '[data-state="running"] span.opacity-55'

export const options = defineStepOptions({
  box: { height: 720 },
  // upstreamCss：registry/a11y-adjustments.json 里 ai-code-run 的每一处改动，用同样的颜色套到上游上。
  upstreamCss: [
    // 行号和输出前的 “›”（亮色 zinc-300 → zinc-500，暗色 zinc-600 → zinc-400）
    `${L} span.select-none.text-zinc-300 { color: ${ZINC_500} !important; }`,
    `${D} span.select-none.dark\\:text-zinc-600 { color: ${ZINC_400} !important; }`,
    // 图表的横轴标签（亮色 zinc-400 → zinc-500，暗色 zinc-500 → zinc-400）
    `${L} figcaption span.text-zinc-400 { color: ${ZINC_500} !important; }`,
    `${D} figcaption span.dark\\:text-zinc-500 { color: ${ZINC_400} !important; }`,
    // 文件条里的状态文字（亮色 zinc-500 → zinc-600）
    `${L} div.h-8.text-zinc-500 { color: ${ZINC_600} !important; }`,
    // Run again 的聚焦环（blue-500/40 → 亮色 blue-600、暗色 blue-400）
    `${L} button.focus-visible\\:ring-blue-500\\/40:focus-visible { --tw-ring-color: ${BLUE_600} !important; }`,
    `${D} button.focus-visible\\:ring-blue-500\\/40:focus-visible { --tw-ring-color: ${BLUE_400} !important; }`,
  ].join('\n'),
  syncStart: {
    ready: async ({ root }) => {
      const dim = await root.locator(DIMMED).count()
      return dim > 0 && dim <= 4
    },
    staticMs: 20000,
  },
})

const again = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'Run again' })
const dimmed = (ctx: StepContext) => ctx.root.locator(DIMMED)

// 每次推进 50ms 直到条件成立：步骤跟着状态走，不靠累计的时间。
async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 12_000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

// 进出场、透明度、blur、图表的条都是动画；标记的滑动和输出的淡入是 JS 动画，要推进假时钟。悬停和聚焦环的过渡走真实时间。
async function settle(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 1500)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(500)
  await advanceClock(ctx.page, 300)
}

async function toDone(ctx: StepContext): Promise<void> {
  await advanceUntil(ctx, async () => (await ctx.root.locator('[data-state="done"]').count()) > 0, 'done')
  await settle(ctx)
}

// 指针停到演示容器里的空白处。
async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

async function expectActive(ctx: StepContext, expected: string): Promise<void> {
  const value = await ctx.page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName ?? null)
  if (value !== expected)
    throw new Error(`焦点应该在 ${expected}，实际 ${value}（${ctx.side}）`)
}

// 跑到还剩 n 行没跑的时候，再等标记滑完（180ms），不跨过下一次 tick（320ms）。
function toDim(n: number) {
  return async (ctx: StepContext): Promise<void> => {
    await advanceUntil(ctx, async () => (await dimmed(ctx).count()) <= n, `${n} 行未跑`)
    await advanceClock(ctx.page, 290)
    await finishAnimations(ctx.page)
    await ctx.page.waitForTimeout(300)
  }
}

export default defineSteps([
  // 第 4、5、6 个可执行行（行号 4、5、7）在跑：标记停在该行。
  { name: 'running-3', run: toDim(4) },
  { name: 'running-4', run: toDim(3) },
  { name: 'running-5', run: toDim(2) },
  // 输出的淡入（250ms）和下一次 tick（320ms）挨得太近，上游 React 的渲染滞后会让两边落在不同的一帧：info。
  { name: 'running-print', run: toDim(1), check: 'info' },
  { name: 'printed', run: toDim(0), check: 'info' },
  { name: 'done', run: toDone },
  { name: 'hover-run-again', run: async (ctx) => {
    await ctx.hover(again(ctx))
    await settle(ctx)
  } },
  { name: 'hover-off', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
  } },
  // 聚焦后按一下 Shift，focus-visible 才会出现。
  { name: 'focus-run-again', run: async (ctx) => {
    await again(ctx).focus()
    await ctx.key('Shift')
    await settle(ctx)
    await expectActive(ctx, 'Run again')
  } },
  // 重新播放：回到第一行，输出和回答淡出。
  { name: 'replay-start', run: async (ctx) => {
    await ctx.key('Enter')
    await advanceClock(ctx.page, 100)
    await finishAnimations(ctx.page)
    await ctx.page.waitForTimeout(300)
  }, check: 'info' },
  { name: 'replay-running', run: toDim(2) },
  { name: 'replay-done', run: toDone },
  { name: 'click-run-again', run: async (ctx) => {
    await park(ctx)
    await ctx.click(again(ctx))
    await advanceClock(ctx.page, 100)
    await finishAnimations(ctx.page)
    await ctx.page.waitForTimeout(300)
  }, check: 'info' },
  { name: 'click-done', run: toDone },
])
