import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示：Auth refactor。代理在跑第一条消息（4 步，每步 1700ms，秒数每 1000ms 加一），队列里有两条（A、B）。
// 一条运行结束 450ms 后队列里的下一条进来；队列空了，列表收起。
// 时间线（假时钟，从挂载算起）：1s 出现 “1/4 · 1s”（syncStart 的起点）；1.7s 第 2 步；3.4s 第 3 步；5.1s 第 4 步；6.8s 完成。
// 前半段在运行中打字、排队，然后点 Stop：队列暂停（“Queue paused”，Resume），之后所有悬停、聚焦、键盘排序、拖动、编辑、删除都在暂停态里做，不受计时影响。
// 再点 Resume，队列一条条进入：用 advanceUntil 等状态，不累计固定时间。
// upstreamCss：registry/a11y-adjustments.json 里 ai-message-queue 的每一处改动（对比度、聚焦环）套到上游上。
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const shadowRing = (selector: string, value: string): string => `${selector}:focus-visible { box-shadow: 0 0 0 2px ${value} !important; }`
// Send 按钮自带内高光和投影，Tailwind 的 box-shadow 顺序是：内阴影、环、投影。
const sendRing = (selector: string, value: string): string => `${selector}:focus-visible { box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.14), 0 0 0 2px ${value}, 0 1px 2px rgb(0 0 0 / 0.16) !important; }`

export const options = defineStepOptions({
  // 卡片最高时（队列三行）约 560px。
  box: { height: 600 },
  upstreamCss: [
    // 步骤计数 “2/4 · 1s” 和队列行的序号：亮色 zinc-400 → 500，暗色 zinc-500 → 400
    `${L} span.shrink-0.text-zinc-400.tabular-nums { color: ${ZINC_500} !important; }`,
    `${D} span.shrink-0.dark\\:text-zinc-500.tabular-nums { color: ${ZINC_400} !important; }`,
    // 标题栏的 “Idle”
    `${L} header > span.text-zinc-400 { color: ${ZINC_500} !important; }`,
    `${D} header > span.dark\\:text-zinc-500 { color: ${ZINC_400} !important; }`,
    // 底部提示
    `${L} p.h-7.text-zinc-400 { color: ${ZINC_500} !important; }`,
    `${D} p.h-7.dark\\:text-zinc-500 { color: ${ZINC_400} !important; }`,
    // 输入框占位文字
    `${L} textarea.placeholder\\:text-zinc-400::placeholder { color: ${ZINC_500} !important; }`,
    `${D} textarea.dark\\:placeholder\\:text-zinc-500::placeholder { color: ${ZINC_400} !important; }`,
    // 队列行的四个图标按钮（亮色 zinc-400 → 500；暗色 zinc-500 在 zinc-900 上已有 3.67:1 不改）
    `${L} button.size-6.text-zinc-400:not(:hover):not(:focus-visible) { color: ${ZINC_500} !important; }`,
    // 聚焦环：上游没有任何聚焦指示（图标按钮只有一层 6% 的底色），加 2px 环
    shadowRing(`${L} button.size-6`, ZINC_500),
    shadowRing(`${D} button.size-6`, ZINC_400),
    shadowRing(`${L} button.rounded-full.px-1`, ZINC_500),
    shadowRing(`${D} button.rounded-full.px-1`, ZINC_400),
    shadowRing(`${L} button.size-8`, ZINC_500),
    shadowRing(`${D} button.size-8`, ZINC_400),
    sendRing(`${L} button.h-8.bg-zinc-900`, ZINC_500),
    sendRing(`${D} button.h-8.bg-zinc-900`, ZINC_500),
    // 环境差异，不是对比度调整：文档站的 ::selection 是绿色，上游是浏览器默认的蓝色；编辑框一打开就全选文字，把上游的选区色对齐过来
    `html:not(.dark) ::selection { background: rgb(21 133 42 / 0.2) !important; }`,
    `html.dark ::selection { background: rgb(76 199 100 / 0.3) !important; }`,
  ].join('\n'),
  syncStart: {
    ready: async ({ root }) => await root.getByText(/^1\/4 · 1s$/).count() > 0,
    staticMs: 3200,
  },
})

const rows = (ctx: StepContext): Locator => ctx.root.locator('ul > li')
const row = (ctx: StepContext, index: number): Locator => rows(ctx).nth(index)
const handle = (ctx: StepContext, index: number): Locator => row(ctx, index).locator('button').first()
const action = (ctx: StepContext, index: number, name: string): Locator => row(ctx, index).getByRole('button', { name, exact: true })
const composer = (ctx: StepContext): Locator => ctx.root.getByRole('textbox', { name: 'Message the agent' })
const button = (ctx: StepContext, name: string): Locator => ctx.root.getByRole('button', { name, exact: true })

// 每次推进 50ms 直到条件成立：步骤跟着状态走，不靠累计的时间。
async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 60_000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

// motion 的 JS 动画（行进出、高度、淡入）要推进假时钟；CSS 过渡由 finishAnimations 结束。
async function settle(ctx: StepContext, ms = 300): Promise<void> {
  await advanceClock(ctx.page, ms)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(200)
  await advanceClock(ctx.page, 100)
}

async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

async function blur(ctx: StepContext): Promise<void> {
  await ctx.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}

async function hoverSettled(ctx: StepContext, target: Locator, ms = 300): Promise<void> {
  await blur(ctx)
  await ctx.hover(target)
  await settle(ctx, ms)
}

// 聚焦后按一下 Shift，focus-visible 才会出现。
async function focusVisible(ctx: StepContext, target: Locator, ms = 300): Promise<void> {
  await park(ctx)
  await target.focus()
  await ctx.key('Shift')
  await settle(ctx, ms)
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

async function cardText(ctx: StepContext): Promise<string> {
  return ((await ctx.root.locator('[data-state]').first().textContent()) ?? '').replace(/\s+/g, ' ')
}

async function expectText(ctx: StepContext, text: string, present = true): Promise<void> {
  const body = await cardText(ctx)
  if (body.includes(text) !== present)
    throw new Error(`文字 “${text}” 应该${present ? '在' : '不在'}卡片里：${body}（${ctx.side}）`)
}

async function rowTexts(ctx: StepContext): Promise<string[]> {
  return rows(ctx).locator('p').allTextContents()
}

async function expectRows(ctx: StepContext, expected: string[]): Promise<void> {
  const texts = await rowTexts(ctx)
  if (JSON.stringify(texts) !== JSON.stringify(expected))
    throw new Error(`队列应该是 ${JSON.stringify(expected)}，实际 ${JSON.stringify(texts)}（${ctx.side}）`)
}

async function dataState(ctx: StepContext): Promise<string> {
  return (await ctx.root.locator('[data-state]').first().getAttribute('data-state')) ?? ''
}

// 拖动中的指针位置（drag-mid 里记下，之后的拖动步骤接着用）。
let pointer = { x: 0, y: 0 }
const hasCounter = async (ctx: StepContext, pattern: RegExp): Promise<boolean> => (await ctx.root.getByText(pattern).count()) > 0

const A = 'Also add a test for expired tokens'
const B = 'Keep the old cookie name for now'
const C = 'Then open a PR'

// 在 Stop 之后的暂停态里，所有行的操作按钮都在（悬停或聚焦行时才显示）。
export default defineSteps([
  // ───────────── 运行中 ─────────────
  { name: 'rest', run: async (ctx) => {
    await settle(ctx, 100)
    await expectRows(ctx, [A, B])
    if (await dataState(ctx) !== 'running')
      throw new Error(`应该在运行（${ctx.side}）`)
  } },
  // 1.7s：第 2 步，状态行换成新的一句（上滑淡入）。
  { name: 'step-2-mid', run: async (ctx) => {
    await advanceUntil(ctx, () => hasCounter(ctx, /^2\/4 · \d+s$/), '第 2 步')
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'step-2', run: async (ctx) => {
    await settle(ctx, 300)
    await expectText(ctx, 'Finding every getSession call')
  } },
  { name: 'hover-stop', run: async (ctx) => {
    await hoverSettled(ctx, button(ctx, 'Stop the agent'), 100)
  } },
  { name: 'focus-stop', run: async (ctx) => {
    await focusVisible(ctx, button(ctx, 'Stop the agent'), 100)
    await expectActive(ctx, 'Stop the agent')
  } },
  // 打字：占位文字是 “Queue a follow-up…”，有字之后 Stop 换成 Queue 按钮（模糊淡入），底部提示不变。
  { name: 'typed', run: async (ctx) => {
    await ctx.click(composer(ctx))
    await park(ctx)
    await ctx.type('Then open a PR')
    await settle(ctx, 200)
    await expectActive(ctx, 'Message the agent')
    await button(ctx, 'Add to queue').waitFor()
  } },
  { name: 'hover-queue', run: async (ctx) => {
    await hoverSettled(ctx, button(ctx, 'Add to queue'), 100)
  } },
  { name: 'focus-queue', run: async (ctx) => {
    await park(ctx)
    await composer(ctx).focus()
    await ctx.key('Tab')
    await settle(ctx, 100)
    await expectActive(ctx, 'Add to queue')
  } },
  // Shift+Enter 在文字里换行，不排队。
  { name: 'shift-enter', run: async (ctx) => {
    await ctx.key('Shift+Tab')
    await ctx.key('Shift+Enter')
    await settle(ctx, 100)
    await expectRows(ctx, [A, B])
    await ctx.key('Backspace')
  } },
  // Enter：排到队尾，文字清空，Stop 回来，队列三条。
  { name: 'enter-queues', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx, 300)
    await expectRows(ctx, [A, B, C])
    await expectActive(ctx, 'Message the agent')
  } },
  // 点 Stop：运行停在当前步，队列暂停。
  { name: 'stop', run: async (ctx) => {
    await ctx.click(button(ctx, 'Stop the agent'))
    await park(ctx)
    await settle(ctx, 300)
    await expectText(ctx, 'Queue paused')
    await expectText(ctx, 'Stopped after')
    if (await dataState(ctx) !== 'idle')
      throw new Error(`应该空闲（${ctx.side}）`)
  } },

  // ───────────── 暂停态：悬停 ─────────────
  { name: 'hover-row', run: async (ctx) => {
    await hoverSettled(ctx, row(ctx, 1).locator('p'))
  } },
  { name: 'hover-handle', run: async (ctx) => {
    await hoverSettled(ctx, handle(ctx, 1))
  } },
  { name: 'hover-edit', run: async (ctx) => {
    await hoverSettled(ctx, action(ctx, 1, 'Edit'))
  } },
  { name: 'hover-send-now', run: async (ctx) => {
    await hoverSettled(ctx, action(ctx, 1, 'Send now'))
  } },
  { name: 'hover-remove', run: async (ctx) => {
    await hoverSettled(ctx, action(ctx, 1, 'Remove from queue'))
  } },
  { name: 'hover-clear', run: async (ctx) => {
    await hoverSettled(ctx, button(ctx, 'Clear'))
  } },
  { name: 'hover-resume', run: async (ctx) => {
    await hoverSettled(ctx, button(ctx, 'Resume'))
  } },
  // ───────────── 暂停态：聚焦 ─────────────
  { name: 'focus-handle', run: async (ctx) => {
    await focusVisible(ctx, handle(ctx, 1))
    await expectActive(ctx, new RegExp(`^Move "${B}"`))
  } },
  { name: 'focus-edit', run: async (ctx) => {
    await focusVisible(ctx, action(ctx, 1, 'Edit'))
    await expectActive(ctx, 'Edit')
  } },
  { name: 'focus-send-now', run: async (ctx) => {
    await focusVisible(ctx, action(ctx, 1, 'Send now'))
    await expectActive(ctx, 'Send now')
  } },
  { name: 'focus-remove', run: async (ctx) => {
    await focusVisible(ctx, action(ctx, 1, 'Remove from queue'))
    await expectActive(ctx, 'Remove from queue')
  } },
  { name: 'focus-clear', run: async (ctx) => {
    await focusVisible(ctx, button(ctx, 'Clear'))
    await expectActive(ctx, 'Clear')
  } },
  { name: 'focus-resume', run: async (ctx) => {
    await focusVisible(ctx, button(ctx, 'Resume'))
    await expectActive(ctx, 'Resume')
  } },

  // ───────────── 键盘排序 ─────────────
  // 手柄上按方向键：A 下移一位，焦点留在 A 的手柄上，朗读区写 “Moved …”。
  { name: 'key-move-down', run: async (ctx) => {
    await focusVisible(ctx, handle(ctx, 0))
    await ctx.key('ArrowDown')
    await settle(ctx, 400)
    await expectRows(ctx, [B, A, C])
    await expectActive(ctx, new RegExp(`^Move "${A}"`))
    await expectText(ctx, `Moved "${A}" to position 2`)
  } },
  { name: 'key-move-up', run: async (ctx) => {
    await ctx.key('ArrowUp')
    await settle(ctx, 400)
    await expectRows(ctx, [A, B, C])
    await expectActive(ctx, new RegExp(`^Move "${A}"`))
    await expectText(ctx, `Moved "${A}" to position 1`)
  } },
  // 已经在最上面：不动。
  { name: 'key-move-top', run: async (ctx) => {
    await ctx.key('ArrowUp')
    await settle(ctx, 300)
    await expectRows(ctx, [A, B, C])
    await expectActive(ctx, new RegExp(`^Move "${A}"`))
  } },
  // 最下面一条再往下：不动。
  { name: 'key-move-bottom', run: async (ctx) => {
    await blur(ctx)
    await focusVisible(ctx, handle(ctx, 2))
    await ctx.key('ArrowDown')
    await settle(ctx, 300)
    await expectRows(ctx, [A, B, C])
  } },

  // ───────────── 拖动排序 ─────────────
  // 拖第三行的手柄往上两行：被拖的行浮起（阴影），其他行让位。
  // 假时钟下的拖动：motion 的 JS 动画（让位、回弹）要推进假时钟，松手后 settle 推进够再截图。
  { name: 'drag-mid', run: async (ctx) => {
    await blur(ctx)
    const box = await handle(ctx, 2).boundingBox()
    if (!box)
      throw new Error('找不到手柄')
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    pointer = { x, y: y - 40 }
    await ctx.drag(handle(ctx, 2), 0, -40, { frames: 10, frameMs: 16, release: false })
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  // 再往上拖到第一行的位置，C 越过 B 和 A。
  { name: 'drag-mid-top', run: async (ctx) => {
    const { x, y } = pointer
    pointer = { x, y: y - 30 }
    for (let i = 1; i <= 8; i++) {
      await ctx.page.mouse.move(x, y - (30 * i) / 8)
      await advanceClock(ctx.page, 16)
    }
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  // 松手前在原地停一会儿，两边的松手速度都是 0。
  { name: 'drag-dropped', run: async (ctx) => {
    await ctx.page.mouse.move(pointer.x, pointer.y)
    await advanceClock(ctx.page, 100)
    await ctx.up()
    await park(ctx)
    await settle(ctx, 300)
    await expectRows(ctx, [C, A, B])
  } },

  // ───────────── 编辑 ─────────────
  // 点铅笔：文字变成输入框，焦点在里面、文字全选。
  { name: 'edit-open', run: async (ctx) => {
    await ctx.click(action(ctx, 0, 'Edit'))
    await park(ctx)
    await settle(ctx, 200)
    await expectActive(ctx, 'Edit queued message')
  } },
  { name: 'edit-typed', run: async (ctx) => {
    await ctx.type('Then open a draft PR')
    await settle(ctx, 100)
  } },
  // Enter 保存，焦点回到铅笔。
  { name: 'edit-enter', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx, 200)
    await expectRows(ctx, ['Then open a draft PR', A, B])
    await expectActive(ctx, 'Edit')
  } },
  // Escape 放弃修改。
  { name: 'edit-escape', run: async (ctx) => {
    await ctx.click(action(ctx, 1, 'Edit'))
    await ctx.type('zzz')
    await ctx.key('Escape')
    await park(ctx)
    await settle(ctx, 200)
    await expectRows(ctx, ['Then open a draft PR', A, B])
    await expectActive(ctx, 'Edit')
  } },
  // 清空后 Enter：不保存空的，恢复原文。
  { name: 'edit-empty', run: async (ctx) => {
    await ctx.click(action(ctx, 1, 'Edit'))
    await ctx.key('ControlOrMeta+a')
    await ctx.key('Backspace')
    await settle(ctx, 100)
    await ctx.key('Enter')
    await park(ctx)
    await settle(ctx, 200)
    await expectRows(ctx, ['Then open a draft PR', A, B])
  } },
  // 点别处（失焦）也保存。
  { name: 'edit-blur', run: async (ctx) => {
    await ctx.click(action(ctx, 1, 'Edit'))
    await ctx.type('Add an expiry test')
    await ctx.click(ctx.root.locator('h2'))
    await park(ctx)
    await settle(ctx, 200)
    await expectRows(ctx, ['Then open a draft PR', 'Add an expiry test', B])
  } },

  // ───────────── 删除（键盘）─────────────
  // 聚焦 Remove 后按 Enter：这一行走掉，焦点去输入框。
  { name: 'remove-key', run: async (ctx) => {
    await focusVisible(ctx, action(ctx, 2, 'Remove from queue'))
    await ctx.key('Enter')
    await settle(ctx, 400)
    await expectRows(ctx, ['Then open a draft PR', 'Add an expiry test'])
    await expectActive(ctx, 'Message the agent')
  } },

  // ───────────── 继续，队列一条条进入 ─────────────
  { name: 'resume-mid', run: async (ctx) => {
    await ctx.click(button(ctx, 'Resume'))
    await park(ctx)
    await advanceClock(ctx.page, 600)
  }, check: 'info' },
  // 第一条进入：用户气泡、新的状态行 “1/3”，队列剩一条，进度条在下一条上。
  { name: 'drained-first', run: async (ctx) => {
    await advanceUntil(ctx, () => hasCounter(ctx, /^1\/3 · 1s$/), '第一条进入')
    await settle(ctx, 100)
    await expectRows(ctx, ['Add an expiry test'])
    if (await dataState(ctx) !== 'running')
      throw new Error(`应该在运行（${ctx.side}）`)
  } },
  // 鼠标点 Remove：队列清空，列表收起（高度和透明度动画）。
  { name: 'remove-click-mid', run: async (ctx) => {
    await ctx.click(action(ctx, 0, 'Remove from queue'))
    await park(ctx)
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'remove-click', run: async (ctx) => {
    await settle(ctx, 400)
    await expectRows(ctx, [])
    await expectText(ctx, 'Queued', false)
  } },

  // ───────────── 运行中再排队：按钮和 Enter ─────────────
  { name: 'queue-by-button', run: async (ctx) => {
    await ctx.click(composer(ctx))
    await ctx.type('Run the linter')
    await ctx.click(button(ctx, 'Add to queue'))
    await park(ctx)
    await settle(ctx, 300)
    await expectRows(ctx, ['Run the linter'])
  } },
  { name: 'queue-second', run: async (ctx) => {
    await ctx.click(composer(ctx))
    await ctx.type('Ship it')
    await ctx.key('Enter')
    await park(ctx)
    await settle(ctx, 300)
    await expectRows(ctx, ['Run the linter', 'Ship it'])
  } },
  // Send now：打断当前的运行（“Stopped after …”），这条马上开始，队列里少一条。
  { name: 'send-now', run: async (ctx) => {
    await ctx.click(action(ctx, 1, 'Send now'))
    await park(ctx)
    await settle(ctx, 400)
    await expectRows(ctx, ['Run the linter'])
    await expectText(ctx, 'Stopped after')
    await expectText(ctx, 'Ship it')
  } },
  // Ctrl+Enter：打断并直接发送输入框里的字。
  { name: 'mod-enter', run: async (ctx) => {
    await ctx.click(composer(ctx))
    await ctx.type('Fix the flaky test')
    await ctx.key('Control+Enter')
    await park(ctx)
    await settle(ctx, 400)
    await expectRows(ctx, ['Run the linter'])
    await expectText(ctx, 'Fix the flaky test')
  } },

  // ───────────── 一条条跑完 ─────────────
  // “Fix the flaky test” 跑完：队列里最后一条进来，列表收起。
  { name: 'drain-last-mid', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await rows(ctx).count()) === 0, '队列清空')
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'drain-last', run: async (ctx) => {
    await settle(ctx, 300)
    await expectText(ctx, 'Run the linter')
    await expectText(ctx, 'Queued', false)
    if (await dataState(ctx) !== 'running')
      throw new Error(`应该在运行（${ctx.side}）`)
  } },
  // 队列是空的时候点 Stop：不暂停，没有 Resume，回到空闲。
  { name: 'stop-empty', run: async (ctx) => {
    await ctx.click(button(ctx, 'Stop the agent'))
    await park(ctx)
    await settle(ctx, 300)
    await expectText(ctx, 'Resume', false)
    if (await dataState(ctx) !== 'idle')
      throw new Error(`应该空闲（${ctx.side}）`)
  } },
  // 空闲：有字时是 Send（箭头）按钮；Enter 或点它开始新的运行。
  { name: 'idle-typed', run: async (ctx) => {
    await ctx.click(composer(ctx))
    await park(ctx)
    await ctx.type('Wrap up')
    await settle(ctx, 200)
    await button(ctx, 'Send').waitFor()
  } },
  { name: 'hover-send', run: async (ctx) => {
    await hoverSettled(ctx, button(ctx, 'Send'), 100)
  } },
  { name: 'focus-send', run: async (ctx) => {
    await park(ctx)
    await composer(ctx).focus()
    await ctx.key('Tab')
    await settle(ctx, 100)
    await expectActive(ctx, 'Send')
  } },
  { name: 'send-run-mid', run: async (ctx) => {
    await ctx.click(button(ctx, 'Send'))
    await park(ctx)
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  // 跑完：状态行变成 “3 steps · 5s”，回复淡入，标题栏回到 Idle。
  { name: 'done-mid', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await dataState(ctx)) === 'idle', '运行结束')
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'done', run: async (ctx) => {
    await settle(ctx, 500)
    await expectText(ctx, '3 steps')
    await expectText(ctx, 'Done, that\'s in. The tests still pass.')
    await expectText(ctx, 'The agent picks up queued messages when it finishes')
  } },
])
