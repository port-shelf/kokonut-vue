import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400 } from '../upstream-css.ts'

// 演示是静态的回答加四个引用，没有自动播放，所以不需要 syncStart。
// 悬停一个引用 120ms 后才开预览（热身期内立即开），移开 90ms 后关；聚焦和点击立即开。
// 来源列表里的行是外链：只悬停和聚焦，从不点击（点了会跳走）。

const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const SKY_600 = 'oklch(58.8% 0.158 241.966)'

export const options = defineStepOptions({
  box: { height: 720 },
  // upstreamCss：registry/a11y-adjustments.json 里 ai-citations 的每一处改动，用同样的颜色套到上游上。
  upstreamCss: [
    // 多来源引用上的 “+1”（opacity-60 → 90）
    `${L} button[data-citation-chip] > span.opacity-60, ${D} button[data-citation-chip] > span.opacity-60 { opacity: 0.9 !important; }`,
    // 来源列表的序号（亮色 zinc-400 → zinc-600）和域名（亮色 zinc-400 → zinc-600，暗色 zinc-500 → zinc-400）
    `${L} a span.w-3.text-zinc-400 { color: ${ZINC_600} !important; }`,
    `${L} a span.hidden.text-zinc-400 { color: ${ZINC_600} !important; }`,
    `${D} a span.hidden.dark\\:text-zinc-500 { color: ${ZINC_400} !important; }`,
    // 三处聚焦环（sky-500/50 → sky-600）
    `${L} .focus-visible\\:ring-sky-500\\/50:focus-visible, ${D} .focus-visible\\:ring-sky-500\\/50:focus-visible { --tw-ring-color: ${SKY_600} !important; }`,
  ].join('\n'),
})

const chip = (ctx: StepContext, index: number): Locator => ctx.root.locator('[data-citation-chip]').nth(index)
const tooltip = (ctx: StepContext): Locator => ctx.root.locator('[role="tooltip"]')
const toggle = (ctx: StepContext): Locator => ctx.root.getByRole('button', { name: '4 sources' })
const row = (ctx: StepContext, index: number): Locator => ctx.root.getByRole('link').nth(index)

// 位置和透明度是有终点的动画，悬停和聚焦环的过渡走真实时间。
async function settle(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 500)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(400)
  await advanceClock(ctx.page, 100)
}

// 指针停到演示容器里的空白处。
async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

async function hoverChip(ctx: StepContext, index: number): Promise<void> {
  await ctx.hover(chip(ctx, index))
  await advanceClock(ctx.page, 200)
  await settle(ctx)
}

async function expectActive(ctx: StepContext, expected: string): Promise<void> {
  const value = await ctx.page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName ?? null)
  if (value !== expected)
    throw new Error(`焦点应该在 ${expected}，实际 ${value}（${ctx.side}）`)
}

async function expectTooltip(ctx: StepContext, shown: boolean): Promise<void> {
  const count = await tooltip(ctx).count()
  if ((count > 0) !== shown)
    throw new Error(`预览应该${shown ? '显示' : '隐藏'}，实际 ${count} 个（${ctx.side}）`)
}

export default defineSteps([
  { name: 'rest', run: settle },
  // 悬停第一个引用：120ms 后预览打开，引用的句子点亮。
  { name: 'hover-chip-1-mid', run: async (ctx) => {
    await ctx.hover(chip(ctx, 0))
    await advanceClock(ctx.page, 150)
  }, check: 'info' },
  { name: 'hover-chip-1', run: async (ctx) => {
    await settle(ctx)
    await expectTooltip(ctx, true)
  } },
  // 在引用之间滑动：预览从一个引用滑到下一个（热身期内立即打开）。
  { name: 'hover-chip-2-glide', run: async (ctx) => {
    await ctx.hover(chip(ctx, 1))
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'hover-chip-2', run: async (ctx) => {
    await settle(ctx)
    await expectTooltip(ctx, true)
  } },
  { name: 'hover-chip-3', run: async (ctx) => {
    await hoverChip(ctx, 2)
  } },
  { name: 'hover-chip-4', run: async (ctx) => {
    await hoverChip(ctx, 3)
  } },
  // 移开：90ms 后预览淡出，句子熄灭。
  { name: 'hover-off', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
    await expectTooltip(ctx, false)
  } },
  // 点击引用：立即打开，聚焦停在引用上；点击别处（按下）收起。
  { name: 'click-chip-2', run: async (ctx) => {
    await ctx.click(chip(ctx, 1))
    await settle(ctx)
    await expectTooltip(ctx, true)
  } },
  { name: 'click-away', run: async (ctx) => {
    await ctx.click(ctx.root.locator('span:text-is("Keep the dropdown quick. ")'))
    await settle(ctx)
    await expectTooltip(ctx, false)
  } },
  // 键盘：聚焦立即打开，焦点环出现（先按 Shift 触发 focus-visible）。
  { name: 'focus-chip-1', run: async (ctx) => {
    await park(ctx)
    await chip(ctx, 0).focus()
    await ctx.key('Shift')
    await settle(ctx)
    await expectActive(ctx, 'Sources: emilkowal.ski')
    await expectTooltip(ctx, true)
  } },
  { name: 'key-tab-chip-2', run: async (ctx) => {
    await ctx.key('Tab')
    await settle(ctx)
    await expectActive(ctx, 'Sources: web.dev, MDN')
  } },
  { name: 'key-tab-chip-3', run: async (ctx) => {
    await ctx.key('Tab')
    await settle(ctx)
    await expectActive(ctx, 'Sources: MDN')
  } },
  { name: 'key-tab-chip-4', run: async (ctx) => {
    await ctx.key('Tab')
    await settle(ctx)
    await expectActive(ctx, 'Sources: emilkowal.ski')
  } },
  // Escape 关掉预览，焦点留在引用上。
  { name: 'key-escape', run: async (ctx) => {
    await ctx.key('Escape')
    await settle(ctx)
    await expectTooltip(ctx, false)
    await expectActive(ctx, 'Sources: emilkowal.ski')
  } },
  // Tab 到 “4 sources” 按钮：聚焦环；引用失焦，预览不在。
  { name: 'focus-sources', run: async (ctx) => {
    await ctx.key('Tab')
    await settle(ctx)
    await expectTooltip(ctx, false)
  } },
  { name: 'hover-sources', run: async (ctx) => {
    await ctx.hover(toggle(ctx))
    await settle(ctx)
  } },
  // 展开来源列表：高度和透明度动画，箭头转 180°。
  { name: 'list-open-mid', run: async (ctx) => {
    await ctx.click(toggle(ctx))
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'list-open', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
  } },
  // 悬停列表里的行：行底色变、箭头变深，对应的引用和句子点亮。
  { name: 'hover-row-2', run: async (ctx) => {
    await ctx.hover(row(ctx, 1))
    await settle(ctx)
  } },
  { name: 'hover-row-3', run: async (ctx) => {
    await ctx.hover(row(ctx, 2))
    await settle(ctx)
  } },
  { name: 'hover-row-off', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
  } },
  // 聚焦行（聚焦同样点亮引用和句子），Tab 到下一行。
  { name: 'focus-row-1', run: async (ctx) => {
    await row(ctx, 0).focus()
    await ctx.key('Shift')
    await settle(ctx)
    await expectActive(ctx, 'A')
  } },
  { name: 'key-tab-row-2', run: async (ctx) => {
    await ctx.key('Tab')
    await settle(ctx)
  } },
  { name: 'key-tab-row-4', run: async (ctx) => {
    await ctx.key('Tab')
    await ctx.key('Tab')
    await settle(ctx)
  } },
  { name: 'blur-row', run: async (ctx) => {
    await row(ctx, 3).blur()
    await settle(ctx)
  } },
  // 收起来源列表。
  { name: 'list-close', run: async (ctx) => {
    await ctx.click(toggle(ctx))
    await park(ctx)
    await settle(ctx)
  } },
])
