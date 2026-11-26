import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示自己往下走：挂载后 900ms 从 running 变成 blocked（卡片出现，等用户点 Continue），点了之后 authorizing 1600ms、connected 1000ms、resumed 1200ms、done（终点，不会循环）。
// 起点取 data-state="blocked" 出现的那一刻：我们的 SSR 页面一开始就渲染 running，没有水合标记可用，blocked 要等挂载后 900ms 的定时器，两边都是同一个时刻。
// 所以挂载后头 900ms 的 running 态截不到；resumed（同样的 running 标签，带 GitHub 标志）覆盖了这个版式。
// skipped 和 connect 互斥，终点也回不去：先走 connect 流程，再用 fresh 重新打开演示走 Not now（鼠标点击）。
// upstreamCss：registry/a11y-adjustments.json 里 ai-connect 的每一处改动，用同样的颜色套到上游上。
const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const EMERALD_700 = 'oklch(50.8% 0.118 165.612)'
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const text = (selector: string, color: string): string => `${selector} { color: ${color} !important; }`

export const options = defineStepOptions({
  box: { height: 520 },
  upstreamCss: [
    // 亮色文字：调用行的目标（kokonut/web）、“Needs GitHub”、被拒绝的范围（含 “Not asked”）
    text(`${L} span.font-mono.text-zinc-400`, ZINC_600),
    text(`${L} span.text-\\[12px\\].text-zinc-500`, ZINC_600),
    text(`${L} li.text-zinc-400`, ZINC_500),
    // 暗色文字
    text(`${D} span.font-mono.dark\\:text-zinc-500`, ZINC_400),
    text(`${D} li.dark\\:text-zinc-500`, ZINC_400),
    // 聚焦环：Continue 按钮（亮色 zinc-400/60 → zinc-500；暗色上游被 dark:ring-1 ring-white/15 盖住，我们改成 2px zinc-400）、Not now（/50 → zinc-500，暗色 zinc-400）
    `${L} button.focus-visible\\:ring-zinc-400\\/60:focus-visible { --tw-ring-color: ${ZINC_500} !important; }`,
    `${D} button.focus-visible\\:ring-zinc-400\\/60:focus-visible { --tw-ring-shadow: 0 0 0 calc(2px + var(--tw-ring-offset-width)) ${ZINC_400} !important; }`,
    `${L} button.focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_500} !important; }`,
    `${D} button.focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_400} !important; }`,
    // 连接成功后按钮的底色（内联 #059669）
    `html .preview-surface button[style*="rgb(5, 150, 105)"] { background-color: ${EMERALD_700} !important; }`,
  ].join('\n'),
  syncStart: {
    ready: async ({ root }) => (await root.locator('[data-state="blocked"]').count()) > 0,
  },
})

const connectButton = (ctx: StepContext) => ctx.root.locator('button[aria-busy]')
const skipButton = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'Not now', exact: true })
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

// 进出场、折叠、对勾、高度都是有终点的动画：motion 的透明度、blur 是 JS 动画，要推进假时钟；height 在假时钟下有时停在中途，所以多等真实时间。
// 只在没有定时器要走的静止态（blocked、done、skipped）用。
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
async function focusVisible(ctx: StepContext, target: ReturnType<typeof connectButton>): Promise<void> {
  await park(ctx)
  await target.focus()
  await ctx.key('Shift')
  await settle(ctx)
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
  // 等进场动画走完：卡片已经出现，Continue with GitHub、Not now 都在。
  { name: 'rest', run: settle },
  { name: 'hover-connect', run: async (ctx) => {
    await ctx.hover(connectButton(ctx))
    await settle(ctx)
  } },
  { name: 'focus-connect', run: ctx => focusVisible(ctx, connectButton(ctx)) },
  { name: 'hover-skip', run: async (ctx) => {
    await ctx.hover(skipButton(ctx))
    await settle(ctx)
  } },
  { name: 'focus-skip', run: ctx => focusVisible(ctx, skipButton(ctx)) },

  // 键盘：Shift+Tab 回到 Continue，Enter 触发（Not now 用鼠标点，在最后从头再走一遍）。
  { name: 'key-back-to-connect', run: async (ctx) => {
    await ctx.key('Shift+Tab')
    await settle(ctx)
    await expectActive(ctx, 'Continue with GitHub')
  } },
  // 按 Enter：按钮变成 “Waiting for GitHub…”，虚线流动，两个按钮都禁用。
  { name: 'connect-waiting', run: async (ctx) => {
    await ctx.key('Enter')
    await park(ctx)
    await advanceClock(ctx.page, 500)
  }, check: 'info' },
  // 1600ms 后连上：线画成绿色，中间变对勾，标题 “GitHub connected”，按钮变绿 “Connected”。
  { name: 'connected', run: async (ctx) => {
    await untilState(ctx, 'connected')
    await advanceClock(ctx.page, 600)
  } },
  // 再过 1000ms：卡片淡出收起，调用行变成 running，右边出现 GitHub 标志。
  { name: 'resumed', run: async (ctx) => {
    await untilState(ctx, 'resumed')
    // 卡片收起（height: auto 的 JS 动画）在假时钟下有时停在中途：先推进、finish，等真实时间，再推进；resumed 只有 1200ms，总共走 ≤ 800ms。
    await advanceClock(ctx.page, 400)
    await finishAnimations(ctx.page)
    await ctx.page.waitForTimeout(500)
    await advanceClock(ctx.page, 200)
  } },
  // 再过 1200ms：调用完成，对勾、结果 #142，底下出现回答。
  { name: 'done', run: async (ctx) => {
    await untilState(ctx, 'done')
    await settle(ctx)
  } },

  // 互斥分支：重新打开演示，等卡片出现后鼠标点 Not now，走到 skipped（终点）。
  { name: 'skip-click', fresh: true, run: async (ctx) => {
    await settle(ctx)
    await ctx.click(skipButton(ctx))
    await untilState(ctx, 'skipped')
    await park(ctx)
    await settle(ctx)
  } },
])
