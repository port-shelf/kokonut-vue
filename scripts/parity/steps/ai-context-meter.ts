import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示挂载后自己长：每 1100ms 一轮（消息 +3.5k、+4.4k、+9.4k、+2.6k……），达到 80%（160k）后 1400ms 压缩（摘要 5.8k、消息清零），再接着长。
// 起点取第一轮落下的那一刻（触发按钮的名字从 58% 变成 60%）：加载期间假时钟暂停，这一刻两边都是 t=0，之后每 1100ms 一轮。
// 数字用 450ms 的 rAF 补间，条的宽度是 500ms 的 CSS 过渡（真实时间）。
// 前面一组步骤（悬停、聚焦）不推进假时钟，t≈600ms，停在第一轮之后；之后每个步骤先推进到下一轮落下（nextTurn），
// 再做动作、推进 400ms + finishAnimations 的 100ms，截图落在轮次落下 550ms 之后（补间已完成、下一轮还没到）。
// 轮次对应的占比：60% → 62% → 67% → 68% → 70%（橙色）→ 75% → 77% → 79% → 84%（满，1400ms 后压缩）→ 31%。
// upstreamCss：registry/a11y-adjustments.json 里 ai-context-meter 的每一处改动，用同样的颜色套到上游上。
const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const ORANGE_800 = 'oklch(47% 0.157 37.304)'
const RED_700 = 'oklch(50.5% 0.213 27.518)'
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const text = (selector: string, color: string): string => `${selector} { color: ${color} !important; }`

export const options = defineStepOptions({
  box: { height: 400 },
  upstreamCss: [
    // “Compacts at 80%”（11px）：亮色 zinc-400 → zinc-500，暗色 zinc-500 → zinc-400
    text(`${L} p.text-\\[11px\\]`, ZINC_500),
    text(`${D} p.text-\\[11px\\]`, ZINC_400),
    // 列表里的数量和占比（悬停底色 zinc-100）：亮色 → zinc-600；占比暗色 zinc-500 → zinc-400
    text(`${L} li.rounded-lg span.ml-auto`, ZINC_600),
    text(`${L} li.rounded-lg span.w-9`, ZINC_600),
    text(`${D} li.rounded-lg span.w-9`, ZINC_400),
    // Free 一行的占比：亮色 zinc-400 → zinc-500，暗色 zinc-500 → zinc-400
    text(`${L} li:not(.rounded-lg) span.w-9`, ZINC_500),
    text(`${D} li:not(.rounded-lg) span.w-9`, ZINC_400),
    // 触发按钮的百分比（橙色、红色，叠在 black/5 上，悬停、展开时 black/10）
    text(`${L} button[aria-controls].text-orange-700`, ORANGE_800),
    text(`${L} button[aria-controls].text-red-600`, RED_700),
    // 聚焦环：触发按钮 zinc-400/50 → zinc-500（亮暗都改）；Compact now 只改亮色 zinc-400/60 → zinc-500
    `${L} button[aria-controls].focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_500} !important; }`,
    `${D} button[aria-controls].focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_500} !important; }`,
    `${L} button.focus-visible\\:ring-zinc-400\\/60:focus-visible { --tw-ring-color: ${ZINC_500} !important; }`,
  ].join('\n'),
  syncStart: {
    ready: async ({ root }) => (await root.locator('button[aria-label^="Context 60%"]').count()) > 0,
  },
})

const trigger = (ctx: StepContext) => ctx.root.locator('button[aria-controls]')
const compact = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'Compact now', exact: true })
const label = (ctx: StepContext) => trigger(ctx).getAttribute('aria-label')

// 每次推进 50ms 直到条件成立：步骤跟着状态走，不靠累计的时间。
async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 15_000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

// 推进到下一轮落下：触发按钮的名字变了。
async function nextTurn(ctx: StepContext): Promise<void> {
  const before = await label(ctx)
  await advanceUntil(ctx, async () => (await label(ctx)) !== before, '下一轮')
}

async function untilLabel(ctx: StepContext, pattern: RegExp): Promise<void> {
  await advanceUntil(ctx, async () => pattern.test((await label(ctx)) ?? ''), String(pattern))
}

// 推进 400ms（面板进出场 160ms / 120ms，补间 450ms 在 100ms 的 finishAnimations 里补完），再等 CSS 过渡。
async function settle(ctx: StepContext, ms = 400): Promise<void> {
  await advanceClock(ctx.page, ms)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(500)
}

// 不动假时钟，只等 CSS 过渡。
async function wait(ctx: StepContext): Promise<void> {
  await ctx.page.waitForTimeout(500)
}

async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

async function expectExpanded(ctx: StepContext, expected: boolean): Promise<void> {
  const value = await trigger(ctx).getAttribute('aria-expanded')
  if (value !== String(expected))
    throw new Error(`aria-expanded 应该是 ${expected}，实际 ${value}（${ctx.side}）`)
}

async function expectActive(ctx: StepContext, expected: string): Promise<void> {
  const value = await ctx.page.evaluate(() => document.activeElement?.textContent?.trim() || document.activeElement?.tagName || '')
  if (!value.includes(expected))
    throw new Error(`焦点应该在 “${expected}”，实际 “${value}”（${ctx.side}）`)
}

async function expectLabel(ctx: StepContext, pattern: RegExp): Promise<void> {
  const value = (await label(ctx)) ?? ''
  if (!pattern.test(value))
    throw new Error(`触发按钮的名字应该匹配 ${pattern}，实际 “${value}”（${ctx.side}）`)
}

// 点演示容器里的空白处（左上角），不碰文档站的导航。
async function clickOutside(ctx: StepContext): Promise<void> {
  const box = await ctx.root.boundingBox()
  if (!box)
    throw new Error(`找不到演示容器（${ctx.side}）`)
  await ctx.page.mouse.click(box.x + 8, box.y + 8)
}

export default defineSteps([
  // 第一轮之后：60%，面板默认打开，数字补间完成。
  { name: 'rest', run: async (ctx) => {
    await settle(ctx, 500)
    await expectExpanded(ctx, true)
    await expectLabel(ctx, /^Context 60%/)
  } },
  // 悬停列表里的一行：这一行加底色，条里其他段变淡（opacity-30）。
  { name: 'hover-row', run: async (ctx) => {
    await ctx.hover(ctx.root.locator('li').filter({ hasText: 'Tools' }))
    await wait(ctx)
  } },
  // 悬停条里的一段：同样的高亮，列表里对应那一行也加底色。
  { name: 'hover-segment', run: async (ctx) => {
    await ctx.hover(ctx.root.locator('div.h-2 > span').nth(2))
    await wait(ctx)
  } },
  // 指针离开条：高亮取消。
  { name: 'leave-bar', run: async (ctx) => {
    await park(ctx)
    await wait(ctx)
  } },
  { name: 'hover-trigger', run: async (ctx) => {
    await ctx.hover(trigger(ctx))
    await wait(ctx)
  } },
  // 聚焦触发按钮：按一下 Shift，focus-visible 才会出现。
  { name: 'focus-trigger', run: async (ctx) => {
    await park(ctx)
    await trigger(ctx).focus()
    await ctx.key('Shift')
    await wait(ctx)
    await expectActive(ctx, '60%')
  } },
  // Tab：触发按钮后面就是面板里的 Compact now。
  { name: 'focus-compact', run: async (ctx) => {
    await ctx.key('Tab')
    await wait(ctx)
    await expectActive(ctx, 'Compact now')
  } },
  { name: 'hover-compact', run: async (ctx) => {
    await ctx.hover(compact(ctx))
    await wait(ctx)
  } },
  // 面板里有焦点时按 Esc：焦点交还触发按钮，面板收起。
  { name: 'escape-closes', run: async (ctx) => {
    await park(ctx)
    await nextTurn(ctx)
    await ctx.key('Escape')
    await settle(ctx)
    await expectExpanded(ctx, false)
    await expectActive(ctx, '%')
    await expectLabel(ctx, /^Context 62%/)
  } },
  // 键盘：焦点在触发按钮上，Enter 打开。
  { name: 'key-open', run: async (ctx) => {
    await nextTurn(ctx)
    await ctx.key('Enter')
    await settle(ctx)
    await expectExpanded(ctx, true)
    await expectLabel(ctx, /^Context 67%/)
  } },
  // 点触发按钮收起（焦点来自鼠标，没有 ring）。
  { name: 'click-close', run: async (ctx) => {
    await nextTurn(ctx)
    await ctx.click(trigger(ctx))
    await park(ctx)
    await settle(ctx)
    await expectExpanded(ctx, false)
  } },
  // 70%：百分比和环变橙色。
  { name: 'click-open-orange', run: async (ctx) => {
    await nextTurn(ctx)
    await ctx.click(trigger(ctx))
    await park(ctx)
    await settle(ctx)
    await expectExpanded(ctx, true)
    await expectLabel(ctx, /^Context 70%/)
  } },
  // 点面板外：收起。
  { name: 'outside-press-closes', run: async (ctx) => {
    await nextTurn(ctx)
    await clickOutside(ctx)
    await park(ctx)
    await settle(ctx)
    await expectExpanded(ctx, false)
  } },
  { name: 'reopen', run: async (ctx) => {
    await nextTurn(ctx)
    await ctx.click(trigger(ctx))
    await park(ctx)
    await settle(ctx)
    await expectExpanded(ctx, true)
  } },
  // 84%：满了，1400ms 后压缩；截图在 550ms，压缩之前。
  { name: 'full-before-compact', run: async (ctx) => {
    await untilLabel(ctx, /^Context 84%/)
    await settle(ctx)
  } },
  // 压缩：摘要从 0 长到 5.8k，消息清零，数字滚动、条缩短（补间进行到一半）。
  { name: 'compacting', run: async (ctx) => {
    await untilLabel(ctx, /^Context 31%/)
    await advanceClock(ctx.page, 150)
  }, check: 'info' },
  // 压缩完成：31%，Compact now 低于 40% 禁用。截图在压缩后 750ms，下一轮（1100ms）之前。
  { name: 'compacted-disabled', run: async (ctx) => {
    await advanceClock(ctx.page, 450)
    await finishAnimations(ctx.page)
    await ctx.page.waitForTimeout(500)
  } },
  // 点 Compact now（和上面的自动压缩互斥的另一条路径）：从头打开演示，在第一轮之后手动压缩。
  { name: 'compact-now', fresh: true, run: async (ctx) => {
    await ctx.click(compact(ctx))
    await park(ctx)
    await settle(ctx, 450)
    await expectLabel(ctx, /^Context 31%/)
  } },
])
