import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示不会自己开始：每张卡等用户决定，决定之后才有计时器（输出每 380ms 一行，拒绝后 240ms 出下一张），所以不需要 syncStart。
// 流程：Allow 第一张 → 输出流完 → 第二张；Deny 第二张 → 第三张（破坏性，按住才允许）→ 按住完成 → Replay → 从头用键盘走一遍。
// upstreamCss：registry/a11y-adjustments.json 里 ai-tool-approval 的每一处改动，用同样的颜色套到上游上。
const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const RED_500 = 'oklch(63.7% 0.237 25.331)'
const RED_700 = 'oklch(50.5% 0.213 27.518)'
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const color = (selector: string, value: string): string => `${selector} { color: ${value} !important; }`
const ring = (selector: string, value: string): string => `${selector}:focus-visible { --tw-ring-color: ${value} !important; }`

export const options = defineStepOptions({
  box: { height: 480 },
  upstreamCss: [
    // 亮色文字：工具名、Asks every time、Destructive、“$”、Denied 行、Replay
    color(`${L} header span.font-mono.text-zinc-400`, ZINC_500),
    color(`${L} .mt-3 > span.text-zinc-400`, ZINC_500),
    color(`${L} header span.text-red-600.bg-red-50`, RED_700),
    color(`${L} pre span.text-zinc-400`, ZINC_500),
    color(`${L} button span.shrink-0.text-zinc-400`, ZINC_600),
    color(`${L} button code.text-zinc-400`, ZINC_600),
    color(`${L} button.py-1.text-zinc-500:not(:hover)`, ZINC_600),
    // 暗色文字
    color(`${D} header span.font-mono.dark\\:text-zinc-500`, ZINC_400),
    color(`${D} .mt-3 > span.dark\\:text-zinc-500`, ZINC_400),
    color(`${D} button span.shrink-0.dark\\:text-zinc-500`, ZINC_400),
    color(`${D} button code.dark\\:text-zinc-500`, ZINC_400),
    // 展开箭头（图形）
    color(`${L} button:not(:hover) svg.ml-auto.text-zinc-400`, ZINC_500),
    // 聚焦环：调用行和 Replay（/40）、Deny（/50）、Allow（/60，只改亮色）、复选框轮廓
    ring(`${L} button.focus-visible\\:ring-zinc-400\\/40`, ZINC_500),
    ring(`${D} button.focus-visible\\:ring-zinc-400\\/40`, ZINC_400),
    ring(`${L} button.focus-visible\\:ring-zinc-400\\/50`, ZINC_500),
    ring(`${D} button.focus-visible\\:ring-zinc-400\\/50`, ZINC_400),
    ring(`${L} button.focus-visible\\:ring-zinc-400\\/60`, ZINC_500),
    // Hold to allow：暗色下 dark:ring-red-400/20 盖过 focus-visible:ring-red-500，上游渲染出 #46272a，我们改成 red-500。
    ring(`${D} button.focus-visible\\:ring-red-500`, RED_500),
    `${L} input:focus-visible + span { outline-color: ${ZINC_500} !important; }`,
  ].join('\n'),
})

const cardOf = (ctx: StepContext, id: string) => ctx.root.locator(`section[data-call-id="${id}"]`)
const allow = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'Allow', exact: true })
const deny = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'Deny', exact: true })
const holdButton = (ctx: StepContext) => ctx.root.getByRole('button', { name: /Press and hold/ })
const replay = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'Replay', exact: true })
const checkbox = (ctx: StepContext) => ctx.root.getByRole('checkbox')
const traceLine = (ctx: StepContext, verb: string) => ctx.root.getByRole('button', { name: new RegExp(`^${verb}`) })

// 每次推进 50ms 直到条件成立：步骤跟着状态走，不靠累计的时间。
async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 12_000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

// 进出场、高度展开收起、对勾都是有终点的动画，先 finish，再等真实时间让结束回调跑完（height: auto 在假时钟下有时停在中途）。
async function settle(ctx: StepContext): Promise<void> {
  // motion 的高度、透明度、blur 是 JS 动画（rAF），finishAnimations 结束不了，要推进假时钟。
  await advanceClock(ctx.page, 600)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(500)
  await advanceClock(ctx.page, 300)
}

// 等下一张卡出现、上一张离开（只剩一张 section），再落定。
async function untilCard(ctx: StepContext, id: string): Promise<void> {
  await advanceUntil(ctx, async () => (await cardOf(ctx, id).count()) > 0, `卡片 ${id}`)
  // 进场的 y、blur 是 motion 的 JS 动画，finishAnimations 结束不了，要推进假时钟。
  await advanceClock(ctx.page, 600)
  await settle(ctx)
  const count = await ctx.root.locator('section').count()
  if (count !== 1)
    throw new Error(`应该只剩 1 张卡，实际 ${count}（${ctx.side}）`)
}

async function untilReplay(ctx: StepContext): Promise<void> {
  await advanceUntil(ctx, async () => (await replay(ctx).count()) > 0, 'Replay 按钮')
  await settle(ctx)
}

// 指针停到演示容器里的空白处。
async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

// 聚焦后按一下 Shift，focus-visible 才会出现。
async function focusVisible(ctx: StepContext, target: ReturnType<typeof allow>): Promise<void> {
  await park(ctx)
  await target.focus()
  await ctx.key('Shift')
  await settle(ctx)
}

async function activeCall(ctx: StepContext): Promise<string | null> {
  return ctx.page.evaluate(() => document.activeElement?.getAttribute('data-call-id') ?? document.activeElement?.tagName ?? null)
}

async function expectActiveCall(ctx: StepContext, id: string): Promise<void> {
  const value = await activeCall(ctx)
  if (value !== id)
    throw new Error(`焦点应该在卡片 ${id}，实际 ${value}（${ctx.side}）`)
}

async function expectExpanded(ctx: StepContext, verb: string, expected: boolean): Promise<void> {
  const value = await traceLine(ctx, verb).getAttribute('aria-expanded')
  if (value !== String(expected))
    throw new Error(`${verb} 的 aria-expanded 应该是 ${expected}，实际 ${value}（${ctx.side}）`)
}

export default defineSteps([
  { name: 'rest', run: settle },
  { name: 'hover-deny', run: async (ctx) => {
    await ctx.hover(deny(ctx))
    await settle(ctx)
  } },
  { name: 'focus-deny', run: ctx => focusVisible(ctx, deny(ctx)) },
  { name: 'hover-allow', run: async (ctx) => {
    await ctx.hover(allow(ctx))
    await settle(ctx)
  } },
  { name: 'focus-allow', run: ctx => focusVisible(ctx, allow(ctx)) },
  { name: 'focus-checkbox', run: ctx => focusVisible(ctx, checkbox(ctx)) },
  // 勾选：对勾的描边过渡走真实时间，settle 里等过了。
  { name: 'check-always', run: async (ctx) => {
    await ctx.page.keyboard.press('Space')
    await settle(ctx)
    if (!(await checkbox(ctx).isChecked()))
      throw new Error(`复选框应该已勾选（${ctx.side}）`)
  } },
  { name: 'uncheck-always', run: async (ctx) => {
    await ctx.click(ctx.root.getByText('Don\'t ask again for'))
    await park(ctx)
    await settle(ctx)
    if (await checkbox(ctx).isChecked())
      throw new Error(`复选框应该已取消（${ctx.side}）`)
  } },

  // 批准第一张：卡片滑走，折成一行 “Running …”，输出一行一行流出来。
  { name: 'allow-streaming', run: async (ctx) => {
    await ctx.click(allow(ctx))
    await advanceClock(ctx.page, 900)
  }, check: 'info' },
  // 输出流完：折成 “Ran …”，第二张卡出现。
  { name: 'first-done-next-card', run: async (ctx) => {
    await park(ctx)
    await untilCard(ctx, 'edit')
  } },
  { name: 'hover-trace', run: async (ctx) => {
    await ctx.hover(traceLine(ctx, 'Ran'))
    await settle(ctx)
  } },
  { name: 'focus-trace', run: ctx => focusVisible(ctx, traceLine(ctx, 'Ran')) },
  { name: 'expand-trace', run: async (ctx) => {
    await ctx.click(traceLine(ctx, 'Ran'))
    await park(ctx)
    await settle(ctx)
    await expectExpanded(ctx, 'Ran', true)
  } },
  { name: 'collapse-trace', run: async (ctx) => {
    await ctx.click(traceLine(ctx, 'Ran'))
    await park(ctx)
    await settle(ctx)
    await expectExpanded(ctx, 'Ran', false)
  } },

  // 拒绝第二张：折成划掉的 “Denied …”，240ms 后第三张（破坏性）出现。
  { name: 'deny-edit', run: async (ctx) => {
    await ctx.click(deny(ctx))
    await park(ctx)
    await untilCard(ctx, 'clean')
  } },
  { name: 'hover-hold', run: async (ctx) => {
    await ctx.hover(holdButton(ctx))
    await settle(ctx)
  } },
  { name: 'focus-hold', run: ctx => focusVisible(ctx, holdButton(ctx)) },
  // 按住：红色填充从左往右扫，截图把 CSS 过渡跳到终点，所以只记录。
  { name: 'hold-partial', run: async (ctx) => {
    await ctx.down(holdButton(ctx))
    await advanceClock(ctx.page, 400)
  }, check: 'info' },
  // 提前松手：填充很快退回去，卡片还在，不会确认。
  { name: 'hold-released-early', run: async (ctx) => {
    await ctx.up()
    await park(ctx)
    await ctx.page.waitForTimeout(500)
    await advanceClock(ctx.page, 1500)
    await settle(ctx)
    if ((await cardOf(ctx, 'clean').count()) !== 1)
      throw new Error(`提前松手不应该确认（${ctx.side}）`)
  } },
  // 按满 900ms：确认，第三张折成 “Running …”，输出流出来。
  { name: 'hold-confirmed-streaming', run: async (ctx) => {
    await ctx.down(holdButton(ctx))
    await advanceClock(ctx.page, 1000)
    await ctx.up()
    await park(ctx)
    await advanceClock(ctx.page, 800)
  }, check: 'info' },
  { name: 'all-done-replay', run: async (ctx) => {
    await untilReplay(ctx)
  } },
  { name: 'expand-last-trace', run: async (ctx) => {
    await ctx.click(traceLine(ctx, 'Ran').last())
    await park(ctx)
    await settle(ctx)
  } },
  { name: 'hover-replay', run: async (ctx) => {
    await ctx.hover(replay(ctx))
    await settle(ctx)
  } },
  { name: 'focus-replay', run: ctx => focusVisible(ctx, replay(ctx)) },
  // 重来：回到第一张卡，焦点跟着进卡片。
  { name: 'replay-click', run: async (ctx) => {
    await ctx.click(replay(ctx))
    await park(ctx)
    await untilCard(ctx, 'test')
    await expectActiveCall(ctx, 'test')
  } },

  // 键盘：Escape 拒绝，焦点移到下一张卡；Tab 到 Allow 再 Enter 批准。
  { name: 'key-escape-denies', run: async (ctx) => {
    await ctx.key('Escape')
    await untilCard(ctx, 'edit')
    await expectActiveCall(ctx, 'edit')
  } },
  { name: 'key-allow', run: async (ctx) => {
    await ctx.key('Tab')
    await ctx.key('Tab')
    await ctx.key('Tab')
    await settle(ctx)
    await ctx.key('Enter')
    await untilCard(ctx, 'clean')
    await expectActiveCall(ctx, 'clean')
  } },
  { name: 'key-focus-hold', run: async (ctx) => {
    await ctx.key('Tab')
    await ctx.key('Tab')
    await settle(ctx)
  } },
  // 键盘按住 Space 900ms：确认。
  { name: 'key-hold-confirms', run: async (ctx) => {
    await ctx.page.keyboard.down('Space')
    await advanceClock(ctx.page, 1000)
    await ctx.page.keyboard.up('Space')
    await untilReplay(ctx)
  } },
])
