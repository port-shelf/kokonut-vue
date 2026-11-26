import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const shadowRing = (selector: string, value: string): string => `${selector}:focus-visible { box-shadow: 0 0 0 2px ${value} !important; }`

// 演示：Lisbon 行程。根上两条分支（Lisbon / Porto），a1 之后两条（u2 / u2b），共 3 个叶子（3 branches）。
// 显示的路径是 u1、a1、u2、a2：第一条用户消息 1/2，第二条用户消息 1/2。
// 切换版本是滑动（exit 方向取决于点的是前一个还是后一个），编辑发送后新分支的回复一次两个词流式写入（45ms），写完 data-state 回到 idle。
// 所有操作都能回到：版本可以来回切，编辑可以取消，所以不需要 fresh。
// upstreamCss：registry/a11y-adjustments.json 里 ai-branches 的每一处改动，用同样的颜色套到上游上（见下）。

export const options = defineStepOptions({
  // 卡片 460px 高，加上容器内边距。
  box: { height: 480 },
  upstreamCss: [
    // 编辑、上一版、下一版的图标和 “1/2”：亮色 zinc-400 → 500，暗色 zinc-500 → 400
    `${L} .h-6.text-zinc-400 { color: ${ZINC_500} !important; }`,
    `${D} .h-6.dark\\:text-zinc-500 { color: ${ZINC_400} !important; }`,
    // 编辑框里的 “Sending starts a new branch”（亮色）zinc-500 → 600
    `${L} p.text-\\[11px\\].text-zinc-500 { color: ${ZINC_600} !important; }`,
    // 编辑、上一版、下一版、Cancel 的聚焦：上游没有任何聚焦指示，加 2px 环（亮色 zinc-500，暗色 zinc-400）；Send 两种模式都用 zinc-500
    shadowRing(`${L} .h-6 button`, ZINC_500),
    shadowRing(`${D} .h-6 button`, ZINC_400),
    shadowRing(`${L} button.h-7:not(.bg-zinc-900)`, ZINC_500),
    shadowRing(`${D} button.h-7:not(.bg-zinc-900)`, ZINC_400),
    shadowRing(`${L} button.h-7.bg-zinc-900`, ZINC_500),
    shadowRing(`${D} button.h-7.bg-zinc-900`, ZINC_500),
    // 树上点的聚焦环 zinc-900/30、white/30 → zinc-500、zinc-400
    `${L} nav button:focus-visible { --tw-ring-color: ${ZINC_500} !important; }`,
    `${D} nav button:focus-visible { --tw-ring-color: ${ZINC_400} !important; }`,
  ].join('\n'),
})

const li = (ctx: StepContext, index: number): Locator => ctx.root.locator('ol > li').nth(index)
const button = (target: Locator, name: string): Locator => target.getByRole('button', { name, exact: true })
const dot = (ctx: StepContext, label: string): Locator => ctx.root.locator(`nav button[aria-label^="${label}"]`)

// 等回复写完，每 50ms 推进一次。
async function waitIdle(ctx: StepContext): Promise<void> {
  for (let i = 0; i < 400; i++) {
    if (await ctx.root.locator('[data-state="streaming"]').count() === 0)
      return
    await advanceClock(ctx.page, 50)
  }
  throw new Error(`回复一直没写完（${ctx.side}）`)
}

// motion 的 JS 动画（滑动、树上的线）要推进假时钟；CSS 过渡由 finishAnimations 结束。
async function settle(ctx: StepContext): Promise<void> {
  await waitIdle(ctx)
  await advanceClock(ctx.page, 600)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(300)
  await advanceClock(ctx.page, 200)
}

async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

async function blur(ctx: StepContext): Promise<void> {
  await ctx.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}

async function hoverSettled(ctx: StepContext, target: Locator): Promise<void> {
  await blur(ctx)
  await ctx.hover(target)
  await settle(ctx)
}

// 聚焦后按一下 Shift，focus-visible 才会出现。
async function focusVisible(ctx: StepContext, target: Locator): Promise<void> {
  await park(ctx)
  await target.focus()
  await ctx.key('Shift')
  await settle(ctx)
}

async function active(ctx: StepContext): Promise<string> {
  return ctx.page.evaluate(() => {
    const el = document.activeElement
    if (!el)
      return 'null'
    if (el.tagName === 'TEXTAREA')
      return 'textarea'
    return el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.tagName
  })
}

async function expectActive(ctx: StepContext, expected: string): Promise<void> {
  const value = await active(ctx)
  if (value !== expected)
    throw new Error(`焦点应该在 ${expected}，实际 ${value}（${ctx.side}）`)
}

async function expectText(ctx: StepContext, text: string, present = true): Promise<void> {
  const body = ((await ctx.root.locator('[data-state]').first().textContent()) ?? '').replace(/\s+/g, ' ')
  if (body.includes(text) !== present)
    throw new Error(`文字 “${text}” 应该${present ? '在' : '不在'}卡片里：${body}（${ctx.side}）`)
}

async function expectDisabled(target: Locator, expected: boolean, side: string): Promise<void> {
  if (await target.isDisabled() !== expected)
    throw new Error(`按钮应该${expected ? '禁用' : '可用'}（${side}）`)
}

async function expectCount(ctx: StepContext, rows: number): Promise<void> {
  const count = await ctx.root.locator('ol > li').count()
  if (count !== rows)
    throw new Error(`应该有 ${rows} 条消息，实际 ${count}（${ctx.side}）`)
}

async function openEdit(ctx: StepContext, index: number): Promise<void> {
  await ctx.click(button(li(ctx, index), 'Edit message'))
  await park(ctx)
  await settle(ctx)
  await expectActive(ctx, 'textarea')
}

export default defineSteps([
  { name: 'rest', run: async (ctx) => {
    await settle(ctx)
    await expectCount(ctx, 4)
    await expectText(ctx, '3 branches')
    await expectText(ctx, '1/2')
  } },

  // 悬停：消息变紫、树上对应的点放大，用户消息的铅笔出现。
  { name: 'hover-user-message', run: async (ctx) => {
    await hoverSettled(ctx, li(ctx, 0).locator('p').first())
  } },
  { name: 'hover-reply', run: async (ctx) => {
    await hoverSettled(ctx, li(ctx, 1).locator('p').first())
  } },
  { name: 'hover-edit', run: async (ctx) => {
    await hoverSettled(ctx, button(li(ctx, 0), 'Edit message'))
  } },
  { name: 'hover-next', run: async (ctx) => {
    await hoverSettled(ctx, button(li(ctx, 0), 'Next version'))
  } },
  // 第一个版本上，Previous 是禁用的：悬停不变。
  { name: 'hover-prev-disabled', run: async (ctx) => {
    await expectDisabled(button(li(ctx, 0), 'Previous version'), true, ctx.side)
    await hoverSettled(ctx, button(li(ctx, 0), 'Previous version'))
  } },
  { name: 'focus-edit', run: async (ctx) => {
    await focusVisible(ctx, button(li(ctx, 0), 'Edit message'))
    await expectActive(ctx, 'Edit message')
  } },
  { name: 'focus-next', run: async (ctx) => {
    await focusVisible(ctx, button(li(ctx, 0), 'Next version'))
    await expectActive(ctx, 'Next version')
  } },
  // 树上不在当前路径的点：悬停和聚焦都会在左边冒出这条消息的提示。
  { name: 'hover-rail-dot', run: async (ctx) => {
    await hoverSettled(ctx, dot(ctx, 'Reply: Spend day 3'))
  } },
  { name: 'focus-rail-dot', run: async (ctx) => {
    await focusVisible(ctx, dot(ctx, 'Reply: Spend day 3'))
    await expectActive(ctx, 'Reply: Spend day 3 eating: custard tarts at Manteigaria, lunch at t')
  } },

  // 点树上的点：显示那条分支（u2b → a2b）。
  { name: 'rail-pick-mid', run: async (ctx) => {
    await ctx.click(dot(ctx, 'Reply: Spend day 3'))
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'rail-pick', run: async (ctx) => {
    await blur(ctx)
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, 'Spend day 3 eating')
    await expectText(ctx, '2/2')
  } },

  // 往回切：Previous 回到 1/2，这时 Previous 禁用，焦点落到 Next 上。
  { name: 'prev-mid', run: async (ctx) => {
    await ctx.click(button(li(ctx, 2), 'Previous version'))
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'prev', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, 'Skip Sintra.')
    await expectText(ctx, '1/2')
    await expectActive(ctx, 'Next version')
  } },
  // 往后切：Next 到 2/2，这时 Next 禁用（箭头淡出），焦点落到 Previous 上。
  { name: 'next-mid', run: async (ctx) => {
    await ctx.click(button(li(ctx, 2), 'Next version'))
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'next', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, 'Spend day 3 eating')
    await expectDisabled(button(li(ctx, 2), 'Next version'), true, ctx.side)
    await expectActive(ctx, 'Previous version')
  } },
  { name: 'hover-next-disabled', run: async (ctx) => {
    await hoverSettled(ctx, button(li(ctx, 2), 'Next version'))
  } },
  { name: 'focus-prev', run: async (ctx) => {
    await focusVisible(ctx, button(li(ctx, 2), 'Previous version'))
    await expectActive(ctx, 'Previous version')
  } },
  // 最上面的分叉：Porto 那条只有两条消息。
  { name: 'top-next-mid', run: async (ctx) => {
    await ctx.click(button(li(ctx, 0), 'Next version'))
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'top-next', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
    await expectCount(ctx, 2)
    await expectText(ctx, 'Porto')
    await expectActive(ctx, 'Previous version')
  } },
  { name: 'top-prev-mid', run: async (ctx) => {
    await ctx.click(button(li(ctx, 0), 'Previous version'))
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  // 回到 Lisbon：停在最近选过的 u2b 上（路径记住了每个分叉的选择）。
  { name: 'top-prev', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
    await expectCount(ctx, 4)
    await expectText(ctx, 'Lisbon')
    await expectActive(ctx, 'Next version')
  } },
  { name: 'back-to-first', run: async (ctx) => {
    await ctx.click(button(li(ctx, 2), 'Previous version'))
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, 'Skip Sintra.')
  } },

  // 编辑第二条用户消息：点铅笔，文字框拿到焦点、光标在末尾。
  { name: 'edit-open', run: async (ctx) => {
    await openEdit(ctx, 2)
    await expectText(ctx, 'Sending starts a new branch')
  } },
  { name: 'edit-typed', run: async (ctx) => {
    await ctx.type(' please')
    await settle(ctx)
  } },
  // Tab：Cancel、Send。
  { name: 'edit-focus-cancel', run: async (ctx) => {
    await ctx.key('Tab')
    await settle(ctx)
    await expectActive(ctx, 'Cancel')
  } },
  { name: 'edit-focus-send', run: async (ctx) => {
    await ctx.key('Tab')
    await settle(ctx)
    await expectActive(ctx, 'Send')
  } },
  { name: 'edit-hover-cancel', run: async (ctx) => {
    await hoverSettled(ctx, ctx.root.getByRole('button', { name: 'Cancel', exact: true }))
  } },
  { name: 'edit-hover-send', run: async (ctx) => {
    await hoverSettled(ctx, ctx.root.getByRole('button', { name: 'Send', exact: true }))
  } },
  // 点 Cancel：回到原样，焦点回到铅笔。
  { name: 'edit-cancel-button', run: async (ctx) => {
    await ctx.click(ctx.root.getByRole('button', { name: 'Cancel', exact: true }))
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, 'Sending starts a new branch', false)
    await expectText(ctx, 'Make day 3 less touristy. please', false)
    await expectActive(ctx, 'Edit message')
  } },
  // Escape 也取消。
  { name: 'edit-escape', run: async (ctx) => {
    await openEdit(ctx, 2)
    await ctx.type(' x')
    await ctx.key('Escape')
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, 'Sending starts a new branch', false)
    await expectActive(ctx, 'Edit message')
  } },
  // 清空：Send 禁用；这时按 Enter 什么也不发，只是关掉编辑。
  { name: 'edit-empty', run: async (ctx) => {
    await openEdit(ctx, 2)
    await ctx.key('ControlOrMeta+a')
    await ctx.key('Backspace')
    await settle(ctx)
    await expectDisabled(ctx.root.getByRole('button', { name: 'Send', exact: true }), true, ctx.side)
  } },
  { name: 'edit-empty-enter', run: async (ctx) => {
    await ctx.key('Enter')
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, 'Sending starts a new branch', false)
    await expectText(ctx, '3 branches')
  } },
  // Shift+Enter 换行，不发送。
  { name: 'edit-shift-enter', run: async (ctx) => {
    await openEdit(ctx, 2)
    await ctx.key('Shift+Enter')
    await ctx.type('Keep it to one beach.')
    await settle(ctx)
    await expectText(ctx, 'Sending starts a new branch')
    await expectText(ctx, '3 branches')
  } },
  // Enter 发送：新分支，回复一次两个词流式写入（info），写完是 “4 branches”，新消息是 3/3，焦点在新消息的铅笔上。
  { name: 'submit-mid', run: async (ctx) => {
    await ctx.key('Enter')
    await advanceClock(ctx.page, 400)
  }, check: 'info' },
  { name: 'submit-mid-late', run: async (ctx) => {
    await advanceClock(ctx.page, 600)
  }, check: 'info' },
  { name: 'submit', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, '4 branches')
    await expectText(ctx, '3/3')
    await expectText(ctx, 'Here is a version built around')
    await expectActive(ctx, 'Edit message')
  } },
  { name: 'submit-prev', run: async (ctx) => {
    await ctx.click(button(li(ctx, 2), 'Previous version'))
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, 'Spend day 3 eating')
    await expectText(ctx, '2/3')
    await expectActive(ctx, 'Previous version')
  } },
  // 用 Send 按钮发送第二条编辑。
  { name: 'send-button', run: async (ctx) => {
    await openEdit(ctx, 2)
    await ctx.type(' again')
    await ctx.click(ctx.root.getByRole('button', { name: 'Send', exact: true }))
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, '5 branches')
    await expectText(ctx, '4/4')
  } },
])
