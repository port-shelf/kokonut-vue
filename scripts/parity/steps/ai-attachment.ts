import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400 } from '../upstream-css.ts'

// 演示自己播放，不循环、不可重来：上传 1400ms，然后每页 260ms 读 12 页，再停 300ms 变成 done，回答在 done 之后淡入。
// 起点取读第一页的那一刻（上传结束后根元素才有 data-state="reading"）：假时钟在加载期间暂停，推进到这一刻对两边都是 t=0。
// 演示里没有文件输入，也没有 error 分支（error 只在传 status 的用法里出现）。
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const RED_700 = 'oklch(50.5% 0.213 27.518)'
const ROSE_700 = 'oklch(51.4% 0.222 16.935)'
const ORANGE_700 = 'oklch(55.3% 0.195 38.402)'
const ORANGE_400 = 'oklch(75% 0.183 55.934)'

export const options = defineStepOptions({
  // upstreamCss：registry/a11y-adjustments.json 里 ai-attachment 的每一处改动，用同样的颜色套到上游上。
  upstreamCss: [
    // 文件图标上的 “PDF”（亮色 red-600 → red-700）
    `${L} span.font-bold.text-red-600 { color: ${RED_700} !important; }`,
    // 条右边的读数（亮色 zinc-400 → zinc-600，暗色 zinc-500 → zinc-400）
    `${L} span.ml-auto.font-mono.text-zinc-400 { color: ${ZINC_600} !important; }`,
    `${D} span.ml-auto.font-mono.dark\\:text-zinc-500 { color: ${ZINC_400} !important; }`,
    // 出错时条里的文字（亮色 rose-600 → rose-700）
    `${L} span.font-medium.text-rose-600 { color: ${ROSE_700} !important; }`,
    // 引用按钮的聚焦环（orange-500/40 → 亮色 orange-700、暗色 orange-400）
    `${L} button.focus-visible\\:ring-orange-500\\/40:focus-visible { --tw-ring-color: ${ORANGE_700} !important; }`,
    `${D} button.focus-visible\\:ring-orange-500\\/40:focus-visible { --tw-ring-color: ${ORANGE_400} !important; }`,
  ].join('\n'),
  syncStart: {
    ready: async ({ root }) => (await root.locator('[data-state="reading"]').count()) > 0,
    // 读完（3120ms）、变成 done（3420ms）、回答淡入（约 0.6s）之后。上游每页的定时器经 React 状态串起来，
    // 假时钟快进时每一跳都要等真实的渲染，6000ms 时上游才读到第 6 页，所以给足时间。
    staticMs: 40000,
  },
})

const count = (ctx: StepContext, text: string) => ctx.root.locator(`span.font-mono:text-is("${text}")`)
const cite = (ctx: StepContext, page: number) => ctx.root.getByRole('button', { name: `Page ${page}`, exact: true })

// 每次推进 50ms 直到条件成立：步骤跟着状态走，不靠累计的时间。
async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 12_000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

// 进出场、对勾、透明度、blur 都是有终点的动画；页面的抬起（y）是 JS 动画，要推进假时钟。悬停和聚焦环的过渡走真实时间。
async function settle(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 600)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(500)
  await advanceClock(ctx.page, 300)
}

function toCount(text: string) {
  return async (ctx: StepContext): Promise<void> => {
    await advanceUntil(ctx, async () => (await count(ctx, text).count()) > 0, text)
  }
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

export default defineSteps([
  // 读第一页的那一刻：上传结束，条出现，第一页在扫描。扫描线是随时间移动的，先看进场刚落定的帧。
  { name: 'reading-first', advance: 400, check: 'info' },
  { name: 'reading-mid', run: toCount('7 / 12'), check: 'info' },
  { name: 'reading-last', run: toCount('12 / 12'), check: 'info' },
  // 读完：对勾描出来，页面全部变亮，回答淡入，带三个引用。
  { name: 'done', run: toDone },
  { name: 'hover-cite-3', run: async (ctx) => {
    await ctx.hover(cite(ctx, 3))
    await settle(ctx)
  } },
  { name: 'hover-cite-6', run: async (ctx) => {
    await ctx.hover(cite(ctx, 6))
    await settle(ctx)
  } },
  // 移开：引用回到灰色，页面落回去。
  { name: 'hover-off', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
  } },
  // 聚焦后按一下 Shift，focus-visible 才会出现；聚焦同样会点亮对应的页面。
  { name: 'focus-cite-3', run: async (ctx) => {
    await cite(ctx, 3).focus()
    await ctx.key('Shift')
    await settle(ctx)
    await expectActive(ctx, 'Page 3')
  } },
  { name: 'key-tab-cite-6', run: async (ctx) => {
    await ctx.key('Tab')
    await settle(ctx)
    await expectActive(ctx, 'Page 6')
  } },
  { name: 'key-tab-cite-9', run: async (ctx) => {
    await ctx.key('Tab')
    await settle(ctx)
    await expectActive(ctx, 'Page 9')
  } },
  // 失焦：页面熄灭。
  { name: 'blur-cite', run: async (ctx) => {
    await cite(ctx, 9).blur()
    await settle(ctx)
  } },
])
