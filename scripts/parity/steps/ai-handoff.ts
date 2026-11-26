import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示挂载后自己往下走（stepMs 1300）：3rd → 2nd（1300ms）→ Next in line（2600ms）→ picking（3900ms，停 900ms）→ joined（4800ms，终点，不会循环）。
// joined 之后：头像飞入 500ms（layoutId），打字点 1600ms，之后回复淡入。
// 起点取 “2nd in line” 出现的那一刻：SSR / 水合前的页面是 “3rd in line”，第一次状态变化要等挂载后 1300ms 的定时器，两边是同一个时刻。
// 静止截图取起点后 1000ms：2nd in line 已经落定，下一次切换（再过 1300ms）还没到。
// stayed 和 joined 互斥，终点也回不去：先走 joined，再用 fresh 重新打开演示点 Keep chatting with AI。
// upstreamCss：registry/a11y-adjustments.json 里 ai-handoff 的每一处改动，用同样的颜色套到上游上。
const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const BLUE_600 = 'oklch(54.6% 0.245 262.881)'
const BLUE_400 = 'oklch(70.7% 0.165 254.624)'
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const text = (selector: string, color: string): string => `${selector} { color: ${color} !important; }`

export const options = defineStepOptions({
  box: { height: 480 },
  upstreamCss: [
    // 亮色文字：卡片上方一行（Handing over to / 2nd in line）和折叠后的一行（12px / 12.5px，zinc-500 → zinc-600）
    text(`${L} div.h-8.px-3.text-zinc-500`, ZINC_600),
    text(`${L} div.h-9.px-3.text-zinc-500`, ZINC_600),
    // 提示 “They’ll see this…”：亮色 zinc-400 → zinc-500，暗色 zinc-500 → zinc-400
    text(`${L} p.text-zinc-400.text-\\[11\\.5px\\]`, ZINC_500),
    text(`${D} p.dark\\:text-zinc-500.text-\\[11\\.5px\\]`, ZINC_400),
    // 聚焦环：Keep chatting with AI（blue-500/40 → blue-600，暗色 blue-400）
    `${L} button.focus-visible\\:ring-blue-500\\/40:focus-visible { --tw-ring-color: ${BLUE_600} !important; }`,
    `${D} button.focus-visible\\:ring-blue-500\\/40:focus-visible { --tw-ring-color: ${BLUE_400} !important; }`,
  ].join('\n'),
  syncStart: {
    staticMs: 2000,
    ready: async ({ root }) => (await root.getByText('2nd in line', { exact: true }).count()) > 0,
  },
})

const stayButton = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'Keep chatting with AI', exact: true })
const stateIs = (ctx: StepContext, state: string) => ctx.root.locator(`[data-state="${state}"]`)

// 每次推进 50ms 直到条件成立：步骤跟着状态走，不靠累计的时间。
async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 8000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

async function untilState(ctx: StepContext, state: string): Promise<void> {
  await advanceUntil(ctx, async () => (await stateIs(ctx, state).count()) > 0, `data-state=${state}`)
}

// 只推进 ms 毫秒的假时钟，再结束有限动画、等真实时间（CSS 过渡、height）。定时器要走的状态里用，ms 要小于下一次切换的间隔。
async function settle(ctx: StepContext, ms = 300): Promise<void> {
  await advanceClock(ctx.page, ms)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(500)
}

async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

async function expectActive(ctx: StepContext, text: string): Promise<void> {
  const value = await ctx.page.evaluate(() => document.activeElement?.textContent?.trim() || document.activeElement?.tagName || '')
  if (!value.includes(text))
    throw new Error(`焦点应该在 “${text}”，实际 “${value}”（${ctx.side}）`)
}

export default defineSteps([
  // 2nd in line：卡片、对勾、头像都已就位。
  { name: 'rest', run: ctx => settle(ctx, 100) },
  { name: 'hover-stay', run: async (ctx) => {
    await ctx.hover(stayButton(ctx))
    await settle(ctx, 100)
  } },
  { name: 'focus-stay', run: async (ctx) => {
    await park(ctx)
    await stayButton(ctx).focus()
    await ctx.key('Shift')
    await settle(ctx, 100)
    await expectActive(ctx, 'Keep chatting with AI')
  } },
  // 失焦，再等位置往前一格：Next in line。
  { name: 'next-in-line', run: async (ctx) => {
    await ctx.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await advanceUntil(ctx, async () => (await ctx.root.getByText('Next in line', { exact: true }).count()) > 0, 'Next in line')
    await settle(ctx, 400)
  } },
  // picking：Nora 的头像描边，另外两个变淡，右上角 “Nora is joining”，按钮禁用。
  { name: 'picking', run: async (ctx) => {
    await untilState(ctx, 'picking')
    await settle(ctx, 300)
  } },
  // joined 刚出现：卡片淡出收起、头像飞入分隔线（中间帧）。
  { name: 'joined-flight', run: async (ctx) => {
    await untilState(ctx, 'joined')
    await advanceClock(ctx.page, 200)
  }, check: 'info' },
  // 头像落定，Nora 在打字（三个点）。
  { name: 'joined-typing', run: async (ctx) => {
    await advanceClock(ctx.page, 800)
    await finishAnimations(ctx.page)
    await ctx.page.waitForTimeout(500)
  }, check: 'info' },
  // 1600ms 后回复淡入，终点。
  { name: 'joined-reply', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await ctx.root.getByText('Hi Mara, Nora here.').count()) > 0, 'reply')
    await advanceClock(ctx.page, 600)
    await finishAnimations(ctx.page)
    await ctx.page.waitForTimeout(500)
    await advanceClock(ctx.page, 300)
  } },

  // 互斥分支：重新打开演示，等到 2nd in line 落定后鼠标点 Keep chatting with AI，走到 stayed（终点）。
  { name: 'stay-click', fresh: true, run: async (ctx) => {
    await settle(ctx, 100)
    await ctx.click(stayButton(ctx))
    await untilState(ctx, 'stayed')
    await park(ctx)
    await advanceClock(ctx.page, 600)
    await finishAnimations(ctx.page)
    await ctx.page.waitForTimeout(500)
    await advanceClock(ctx.page, 300)
  } },
])
