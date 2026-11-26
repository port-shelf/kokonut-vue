import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示：左边是对话（开场白、三个建议芯片、输入框），右边是六条记忆（三组）和 Use memory 开关。
// 没有自动播放：挂载后静止，所以不需要 syncStart。点芯片或发送一条消息后，定时器依次跑：
// 回复每 45ms 多一个词 → 写完后保存记忆；有被替换的旧记忆时先划掉，320ms 后新的一条插到它下面；
// 划掉的 1600ms 后收起；新记忆的底色和对勾 2400ms 后褪去；点聊天里的 “Saved to memory” 高亮那条 1200ms；Forget 后 Undo 条 5000ms 后消失。
// 每个阶段用 advanceUntil 等状态标记（data-state、行文字），不累计固定时间。
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const ZINC_300 = 'oklch(87.1% 0.006 286.286)'
const ZINC_400 = 'oklch(70.5% 0.015 286.067)'
const ZINC_500 = 'oklch(55.2% 0.016 285.938)'
const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const color = (selector: string, value: string): string => `${selector} { color: ${value} !important; }`
const shadowRing = (selector: string, value: string): string => `${selector}:focus-visible { box-shadow: 0 0 0 2px ${value} !important; }`
// Send 自带的高光和投影。
const FILLED = 'inset 0 1px 0 rgb(255 255 255 / 0.14), 0 1px 2px rgb(0 0 0 / 0.16)'
const sendRing = (selector: string, value: string): string => `${selector}:focus-visible { box-shadow: 0 0 0 2px ${value}, ${FILLED} !important; }`

export const options = defineStepOptions({
  box: { height: 560 },
  // upstreamCss：registry/a11y-adjustments.json 里 ai-memory 的每一处改动套到上游上。
  upstreamCss: [
    // 分组名和记忆条数：亮色 zinc-400 → 500，暗色 zinc-500 → 400
    color(`${L} p.pb-1.text-zinc-400`, ZINC_500),
    color(`${D} p.pb-1.dark\\:text-zinc-500`, ZINC_400),
    color(`${L} span.tabular-nums.text-zinc-400`, ZINC_500),
    color(`${D} span.tabular-nums.dark\\:text-zinc-500`, ZINC_400),
    // 每条记忆的日期：亮色 zinc-400 → 600（新记忆、高亮的底色上 500 不够），暗色 zinc-500 → 400
    color(`${L} p > span.whitespace-nowrap.text-zinc-400`, ZINC_600),
    color(`${D} p > span.whitespace-nowrap.dark\\:text-zinc-500`, ZINC_400),
    // 被替换（划掉）的记忆文字
    color(`${L} span.bg-no-repeat.text-zinc-400`, ZINC_500),
    color(`${D} span.bg-no-repeat.dark\\:text-zinc-500`, ZINC_400),
    // 聊天里 “Saved to memory · 内容” 的内容
    color(`${L} span.truncate > span.text-zinc-400`, ZINC_500),
    color(`${D} span.truncate > span.dark\\:text-zinc-500`, ZINC_400),
    // 输入框占位文字
    `${L} input::placeholder { color: ${ZINC_500} !important; }`,
    `${D} input::placeholder { color: ${ZINC_400} !important; }`,
    // 记忆行的 Edit / Forget 图标：亮色 zinc-400 → 500（暗色 zinc-500 已有 3.8:1 不改）
    color(`${L} button.size-6.text-zinc-400:not(:hover):not(:focus-visible)`, ZINC_500),
    // 聚焦环：上游的图标按钮、芯片、Send、开关、聊天里的保存行、Undo 都没有（或几乎看不见）聚焦指示，我们补 2px 环
    shadowRing(`${L} button.size-6`, ZINC_500),
    shadowRing(`${D} button.size-6`, ZINC_400),
    shadowRing(`${L} button.h-7`, ZINC_500),
    shadowRing(`${D} button.h-7`, ZINC_400),
    shadowRing(`${L} button[role="switch"]`, ZINC_500),
    shadowRing(`${D} button[role="switch"]`, ZINC_400),
    shadowRing(`${L} button.text-left`, ZINC_500),
    shadowRing(`${D} button.text-left`, ZINC_400),
    sendRing(`${L} button[aria-label="Send"]`, ZINC_500),
    sendRing(`${D} button[aria-label="Send"]`, ZINC_500),
    shadowRing(`${L} button.h-6.px-2\\.5`, ZINC_300),
    shadowRing(`${D} button.h-6.px-2\\.5`, ZINC_600),
    // 环境差异，不是对比度调整：文档站的 ::selection 是绿色，上游是浏览器默认的蓝色；编辑框一打开就全选文字，把上游的选区色对齐过来
    'html:not(.dark) ::selection, html:not(.dark) .preview-surface input::selection { background: rgb(21 133 42 / 0.2) !important; }',
    'html.dark ::selection, html.dark .preview-surface input::selection { background: rgb(76 199 100 / 0.3) !important; }',
  ].join('\n'),
})

const row = (ctx: StepContext, text: string): Locator => ctx.root.locator('li[data-memory]', { hasText: text })
const rowButton = (ctx: StepContext, verb: 'Edit' | 'Forget', text: string): Locator => ctx.root.getByRole('button', { name: `${verb} “${text}”`, exact: true })
const composer = (ctx: StepContext): Locator => ctx.root.getByRole('textbox', { name: 'Message' })
const button = (ctx: StepContext, name: string): Locator => ctx.root.getByRole('button', { name, exact: true })
const toggle = (ctx: StepContext): Locator => ctx.root.getByRole('switch', { name: 'Use memory', exact: true })
const chip = (ctx: StepContext, text: string): Locator => ctx.root.getByRole('button', { name: text, exact: true })
const editor = (ctx: StepContext): Locator => ctx.root.getByRole('textbox', { name: 'Edit memory' })

async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 20_000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
    // 退出动画走 Web Animations，假时钟下不会自己结束，等状态时顺手结束有终点的动画。
    await ctx.page.evaluate(() => document.getAnimations().forEach((animation) => {
      if (Number.isFinite(animation.effect?.getComputedTiming().endTime))
        animation.finish()
    }))
  }
}

// motion 的 JS 动画（行进出、高度、淡入）要推进假时钟；CSS 过渡由 finishAnimations 结束。
async function settle(ctx: StepContext, ms = 300): Promise<void> {
  await advanceClock(ctx.page, ms)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(200)
  await advanceClock(ctx.page, 100)
}

// 带错开退场的换值要 settle 两轮。
async function settleTwice(ctx: StepContext): Promise<void> {
  await settle(ctx)
  await settle(ctx)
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
    return el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.tagName
  })
}

async function expectActive(ctx: StepContext, expected: string | RegExp): Promise<void> {
  const value = await active(ctx)
  const ok = typeof expected === 'string' ? value === expected : expected.test(value)
  if (!ok)
    throw new Error(`焦点应该在 ${expected}，实际 ${value}（${ctx.side}）`)
}

async function bodyText(ctx: StepContext): Promise<string> {
  return ((await ctx.root.textContent()) ?? '').replace(/\s+/g, ' ')
}

async function expectText(ctx: StepContext, text: string, present = true): Promise<void> {
  const body = await bodyText(ctx)
  if (body.includes(text) !== present)
    throw new Error(`文字 “${text}” 应该${present ? '在' : '不在'}卡片里：${body}（${ctx.side}）`)
}

async function dataState(ctx: StepContext): Promise<string> {
  return (await ctx.root.locator('[data-state]').first().getAttribute('data-state')) ?? ''
}

async function has(ctx: StepContext, text: string): Promise<boolean> {
  return (await bodyText(ctx)).includes(text)
}

async function rowTexts(ctx: StepContext): Promise<string[]> {
  return ctx.root.locator('li[data-memory] p > span:first-child').allTextContents()
}

async function expectRows(ctx: StepContext, expected: string[]): Promise<void> {
  const texts = await rowTexts(ctx)
  if (JSON.stringify(texts) !== JSON.stringify(expected))
    throw new Error(`记忆应该是 ${JSON.stringify(expected)}，实际 ${JSON.stringify(texts)}（${ctx.side}）`)
}

const BASE = ['Goes by Samantha', 'Lives in Berlin', 'Is pescatarian', 'Likes food very spicy', 'Product designer at Fieldwork', 'Wants short, direct answers']
const LISBON = 'Lives in Lisbon, moved Oct 2026'

export default defineSteps([
  { name: 'rest', run: async (ctx) => {
    await settle(ctx, 100)
    await expectRows(ctx, BASE)
    await expectText(ctx, 'Hi Samantha.')
  } },

  // ───────────── 悬停 / 聚焦（静止态）─────────────
  { name: 'hover-row', run: async (ctx) => {
    await hoverSettled(ctx, row(ctx, 'Lives in Berlin').locator('p'))
  } },
  { name: 'hover-edit', run: async (ctx) => {
    await hoverSettled(ctx, rowButton(ctx, 'Edit', 'Lives in Berlin'))
  } },
  { name: 'hover-forget', run: async (ctx) => {
    await hoverSettled(ctx, rowButton(ctx, 'Forget', 'Lives in Berlin'))
  } },
  { name: 'hover-chip', run: async (ctx) => {
    await hoverSettled(ctx, chip(ctx, 'I\'m vegetarian now'))
  } },
  { name: 'hover-switch', run: async (ctx) => {
    await hoverSettled(ctx, toggle(ctx))
  } },
  { name: 'focus-edit', run: async (ctx) => {
    await focusVisible(ctx, rowButton(ctx, 'Edit', 'Lives in Berlin'))
    await expectActive(ctx, 'Edit “Lives in Berlin”')
  } },
  { name: 'focus-forget', run: async (ctx) => {
    await focusVisible(ctx, rowButton(ctx, 'Forget', 'Lives in Berlin'))
    await expectActive(ctx, 'Forget “Lives in Berlin”')
  } },
  { name: 'focus-chip', run: async (ctx) => {
    await focusVisible(ctx, chip(ctx, 'I\'m vegetarian now'))
    await expectActive(ctx, 'I\'m vegetarian now')
  } },
  { name: 'focus-switch', run: async (ctx) => {
    await focusVisible(ctx, toggle(ctx))
    await expectActive(ctx, 'Use memory')
  } },
  { name: 'focus-composer', run: async (ctx) => {
    await park(ctx)
    await composer(ctx).focus()
    await ctx.key('Shift')
    await settle(ctx, 100)
    await expectActive(ctx, 'Message')
  } },

  // ───────────── 打字、发送 ─────────────
  { name: 'typed', run: async (ctx) => {
    await ctx.click(composer(ctx))
    await park(ctx)
    await ctx.type('Hello there')
    await settle(ctx, 100)
    await button(ctx, 'Send').waitFor()
  } },
  { name: 'hover-send', run: async (ctx) => {
    await hoverSettled(ctx, button(ctx, 'Send'))
  } },
  { name: 'focus-send', run: async (ctx) => {
    await park(ctx)
    await composer(ctx).focus()
    await ctx.key('Tab')
    await settle(ctx, 100)
    await expectActive(ctx, 'Send')
  } },
  // 没有要记的：回复一个词一个词写出，不保存。
  { name: 'send-plain-mid', run: async (ctx) => {
    await ctx.click(button(ctx, 'Send'))
    await park(ctx)
    await advanceClock(ctx.page, 200)
  }, check: 'info' },
  { name: 'send-plain', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await dataState(ctx)) === 'idle', '回复写完')
    await settle(ctx)
    await expectText(ctx, 'Got it. Nothing in that I need to remember.')
    await expectRows(ctx, BASE)
  } },

  // ───────────── 芯片：替换一条记忆 ─────────────
  { name: 'chip-click-mid', run: async (ctx) => {
    await ctx.click(chip(ctx, 'I just moved to Lisbon'))
    await park(ctx)
    await advanceClock(ctx.page, 300)
  }, check: 'info' },
  // 写完后旧的一条划掉（Replaced），320ms 后新的一条插到它下面。
  { name: 'struck-mid', run: async (ctx) => {
    await advanceUntil(ctx, () => has(ctx, 'Replaced'), '旧记忆被划掉')
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'struck', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await rowTexts(ctx)).includes(LISBON), '新记忆插入')
    await settle(ctx, 300)
    await expectText(ctx, 'Replaced')
    await expectText(ctx, 'Memory updated')
  } },
  // 1600ms 后划掉的一条收起。
  { name: 'folded', run: async (ctx) => {
    await advanceUntil(ctx, async () => !(await has(ctx, 'Replaced')), '划掉的收起')
    await settle(ctx, 400)
    await expectRows(ctx, ['Goes by Samantha', LISBON, ...BASE.slice(2)])
  } },
  // 2400ms 后新记忆的底色和对勾褪去。
  { name: 'tint-faded', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await ctx.root.locator('svg[aria-label="Just saved"]').count()) === 0, '新记忆褪色', 30_000)
    await settle(ctx, 400)
  } },
  { name: 'hover-saved-line', run: async (ctx) => {
    await hoverSettled(ctx, ctx.root.getByRole('button', { name: /^Memory updated/ }))
  } },
  { name: 'focus-saved-line', run: async (ctx) => {
    await focusVisible(ctx, ctx.root.getByRole('button', { name: /^Memory updated/ }))
    await expectActive(ctx, /^Memory updated/)
  } },
  // 点 “Memory updated”：对应那条记忆高亮 1200ms。
  { name: 'flash-mid', run: async (ctx) => {
    await blur(ctx)
    await ctx.click(ctx.root.getByRole('button', { name: /^Memory updated/ }))
    await park(ctx)
    await advanceClock(ctx.page, 60)
  }, check: 'info' },
  { name: 'flash', run: async (ctx) => {
    await advanceClock(ctx.page, 300)
    await finishAnimations(ctx.page)
    await ctx.page.waitForTimeout(200)
  } },
  { name: 'flash-end', run: async (ctx) => {
    await advanceClock(ctx.page, 1300)
    await settle(ctx, 100)
  } },

  // ───────────── 打字发送：只新增，不替换 ─────────────
  { name: 'type-send-enter', run: async (ctx) => {
    await blur(ctx)
    await ctx.click(composer(ctx))
    await ctx.type('My daughter Ava starts school next year')
    await ctx.key('Enter')
    await park(ctx)
    await advanceUntil(ctx, async () => (await rowTexts(ctx)).includes('Has a daughter, Ava, starting school next year'), '新增记忆')
    await settle(ctx, 300)
    await expectText(ctx, 'Saved to memory')
  } },
  { name: 'new-tint-faded', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await ctx.root.locator('svg[aria-label="Just saved"]').count()) === 0, '新记忆褪色', 30_000)
    await settle(ctx, 400)
    await expectActive(ctx, 'Message')
  } },

  // ───────────── 编辑 ─────────────
  { name: 'edit-open', run: async (ctx) => {
    await blur(ctx)
    await ctx.click(rowButton(ctx, 'Edit', 'Goes by Samantha'))
    await park(ctx)
    await settle(ctx, 200)
    await expectActive(ctx, 'Edit memory')
  } },
  { name: 'edit-typed', run: async (ctx) => {
    await ctx.type('Goes by Sam')
    await settle(ctx, 100)
  } },
  { name: 'edit-enter', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx, 200)
    await expectActive(ctx, 'Edit “Goes by Sam”')
    await expectText(ctx, 'Goes by Sam')
  } },
  { name: 'edit-escape', run: async (ctx) => {
    await ctx.click(rowButton(ctx, 'Edit', 'Is pescatarian'))
    await ctx.type('zzz')
    await ctx.key('Escape')
    await park(ctx)
    await settle(ctx, 200)
    await expectActive(ctx, 'Edit “Is pescatarian”')
    await expectText(ctx, 'zzz', false)
  } },
  { name: 'edit-empty', run: async (ctx) => {
    await ctx.click(rowButton(ctx, 'Edit', 'Is pescatarian'))
    await ctx.key('ControlOrMeta+a')
    await ctx.key('Backspace')
    await settle(ctx, 100)
    await ctx.key('Enter')
    await park(ctx)
    await settle(ctx, 200)
    await expectText(ctx, 'Is pescatarian')
  } },
  { name: 'edit-blur', run: async (ctx) => {
    await ctx.click(rowButton(ctx, 'Edit', 'Is pescatarian'))
    await ctx.type('Eats fish only')
    await ctx.click(ctx.root.locator('h2').first())
    await park(ctx)
    await settle(ctx, 200)
    await expectText(ctx, 'Eats fish only')
  } },
  { name: 'edit-open-field', run: async (ctx) => {
    await ctx.click(rowButton(ctx, 'Edit', 'Eats fish only'))
    await park(ctx)
    await settle(ctx, 100)
    await editor(ctx).waitFor()
  } },
  { name: 'edit-field-escape', run: async (ctx) => {
    await ctx.key('Escape')
    await settle(ctx, 100)
  } },

  // ───────────── 删除 ─────────────
  { name: 'forget-click-mid', run: async (ctx) => {
    await ctx.click(rowButton(ctx, 'Forget', 'Likes food very spicy'))
    await park(ctx)
    await advanceClock(ctx.page, 80)
  }, check: 'info' },
  { name: 'forget-click', run: async (ctx) => {
    await settle(ctx, 300)
    await expectText(ctx, 'Forgot “Likes food very spicy”')
    await expectText(ctx, 'Likes food very spicy Sep 12', false)
  } },
  { name: 'hover-undo', run: async (ctx) => {
    await hoverSettled(ctx, button(ctx, 'Undo'))
  } },
  { name: 'focus-undo', run: async (ctx) => {
    await focusVisible(ctx, button(ctx, 'Undo'))
    await expectActive(ctx, 'Undo')
  } },
  // Undo：行回到原来的位置，焦点不在记忆里时不抢焦点。
  { name: 'undo-click', run: async (ctx) => {
    await blur(ctx)
    await ctx.click(button(ctx, 'Undo'))
    await park(ctx)
    await settle(ctx, 400)
    await expectText(ctx, 'Likes food very spicy')
    await expectText(ctx, 'Forgot', false)
  } },
  // 键盘：聚焦 Forget 按 Enter，焦点去 Undo；再按 Enter，焦点回到这一行的第一个按钮。
  { name: 'forget-key', run: async (ctx) => {
    await focusVisible(ctx, rowButton(ctx, 'Forget', 'Wants short, direct answers'))
    await ctx.key('Enter')
    await settle(ctx, 400)
    await expectText(ctx, 'Forgot “Wants short, direct answers”')
    await expectActive(ctx, 'Undo')
  } },
  { name: 'undo-key', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx, 400)
    await expectText(ctx, 'Forgot', false)
    await expectActive(ctx, 'Edit “Wants short, direct answers”')
  } },
  // 第二条 Forget 顶掉第一条的 Undo；5 秒后 Undo 条消失。
  { name: 'forget-two', run: async (ctx) => {
    await blur(ctx)
    await ctx.click(rowButton(ctx, 'Forget', 'Product designer at Fieldwork'))
    await settle(ctx, 200)
    await ctx.click(rowButton(ctx, 'Forget', 'Wants short, direct answers'))
    await park(ctx)
    await settle(ctx, 300)
    await expectText(ctx, 'Forgot “Wants short, direct answers”')
  } },
  { name: 'forget-expired', run: async (ctx) => {
    await advanceUntil(ctx, async () => !(await has(ctx, 'Forgot')), 'Undo 条消失')
    await settle(ctx, 300)
  } },

  // ───────────── 关掉记忆 ─────────────
  { name: 'memory-off', run: async (ctx) => {
    await ctx.click(toggle(ctx))
    await park(ctx)
    await settle(ctx, 300)
    await expectText(ctx, 'Off')
  } },
  { name: 'off-reply', run: async (ctx) => {
    await ctx.click(composer(ctx))
    await ctx.type('Please call me Sam')
    await ctx.key('Enter')
    await park(ctx)
    await advanceUntil(ctx, async () => (await dataState(ctx)) === 'idle', '回复写完')
    await settleTwice(ctx)
    await expectText(ctx, 'Memory is off, so I won\'t save anything from this chat.')
  } },
  { name: 'memory-on', run: async (ctx) => {
    await ctx.click(toggle(ctx))
    await park(ctx)
    await settle(ctx, 300)
  } },
  // 用完所有芯片：芯片区淡出。
  { name: 'chips-used', run: async (ctx) => {
    for (const text of ['I\'m vegetarian now', 'I started at Linear as a design engineer']) {
      await ctx.click(chip(ctx, text))
      await park(ctx)
      await advanceUntil(ctx, async () => (await dataState(ctx)) === 'idle', '回复写完')
      await settleTwice(ctx)
    }
    await expectText(ctx, 'I started at Linear', true)
  } },
])
