import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示：三段文字，一开始就选中第二段第一句（“Due to the fact … before.”），选中句下面是编辑条（输入框、四个快捷动作）。
// 流程：输入指令或点快捷动作 → 流式写入（write head 一个词一个词走过 diff，约 1–2 秒）→ 审阅（Discard / Try again / Accept，焦点自动落到 Accept）。
// 演示的 rewrite 是同步的，所以“thinking / Stop”和错误提示走不到（要传自己的 rewrite）。
// 选中文字：用 Range 设选区（触发 selectionchange，450ms 后捕获）和双击（pointerup 立刻捕获）两条路。
// 接受会改文档，回不去：接受之前的步骤都能回到“没有选中”，接受的两条分支（点击、快捷键）后一条用 fresh。

const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const ZINC_800 = 'oklch(27.4% 0.006 286.033)'
const color = (selector: string, value: string): string => `${selector} { color: ${value} !important; }`
const ringColor = (selector: string, value: string): string => `${selector}:focus-visible { --tw-ring-color: ${value} !important; }`
const shadowRing = (selector: string, value: string): string => `${selector}:focus-visible { box-shadow: 0 0 0 2px ${value} !important; }`
const insetRing = (selector: string, value: string): string => `${selector}:focus-visible { box-shadow: inset 0 0 0 2px ${value} !important; }`
// 圆形的 Rewrite 按钮自带高光和投影，聚焦环（1px 间隔 + 2px 环）和它们叠在一起。
const FILLED = 'inset 0 1px 0 rgb(255 255 255 / 0.14), 0 1px 2px rgb(0 0 0 / 0.16)'
const rewriteRing = (selector: string, ring: string, gap: string): string => `${selector}:focus-visible { box-shadow: 0 0 0 1px ${gap}, 0 0 0 3px ${ring}, ${FILLED} !important; }`

export const options = defineStepOptions({
  // 卡片约 480px 高；选中最后一段时底部多留 132px 放编辑条，到 540px 左右。
  box: { height: 600 },
  // upstreamCss：registry/a11y-adjustments.json 里 ai-inline-edit 的每一处改动，用同样的颜色套到上游上。
  upstreamCss: [
    // 标题栏的 “Draft”、流式写入条里的 “· 指令”、划掉的词：亮色 zinc-400 → 500，暗色 zinc-500 → 400
    color(`${L} header > span.text-zinc-400`, ZINC_500),
    color(`${D} header > span.dark\\:text-zinc-500`, ZINC_400),
    color(`${L} p.truncate > span.text-zinc-400`, ZINC_500),
    color(`${D} p.truncate > span.dark\\:text-zinc-500`, ZINC_400),
    color(`${L} del.text-zinc-400`, ZINC_500),
    color(`${D} del.dark\\:text-zinc-500`, ZINC_400),
    // 输入框的占位文字
    `${L} input::placeholder { color: ${ZINC_500} !important; }`,
    `${D} input::placeholder { color: ${ZINC_400} !important; }`,
    // 聚焦环：Discard、Try again、上一版、下一版（亮色 zinc-900/15、暗色 white/20 → zinc-500、zinc-400），Accept（亮色 zinc-900/30 → zinc-500，暗色 white/40 已有 3.64:1 不改）
    ringColor(`${L} .focus-visible\\:ring-zinc-900\\/15`, ZINC_500),
    ringColor(`${D} .dark\\:focus-visible\\:ring-white\\/20`, ZINC_400),
    ringColor(`${L} .focus-visible\\:ring-zinc-900\\/30`, ZINC_500),
    // 聚焦环：上游没有聚焦指示的 Skip、Rewrite，和只靠底色变化的快捷动作（内描边加粗到 2px）
    shadowRing(`${L} button:has(> svg.fill-current)`, ZINC_500),
    shadowRing(`${D} button:has(> svg.fill-current)`, ZINC_400),
    rewriteRing(`${L} button[aria-label="Rewrite"]`, ZINC_500, 'white'),
    rewriteRing(`${D} button[aria-label="Rewrite"]`, ZINC_400, ZINC_800),
    insetRing(`${L} button.ring-inset`, ZINC_500),
    insetRing(`${D} button.ring-inset`, ZINC_400),
  ].join('\n'),
})

const input = (ctx: StepContext): Locator => ctx.root.getByRole('textbox', { name: 'Tell AI how to edit the selection' })
const button = (ctx: StepContext, name: string): Locator => ctx.root.getByRole('button', { name, exact: true })
const accept = (ctx: StepContext): Locator => ctx.root.locator('button', { hasText: 'Accept' })
const bar = (ctx: StepContext): Locator => ctx.root.getByRole('group', { name: 'Edit with AI' })

async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

async function blur(ctx: StepContext): Promise<void> {
  await ctx.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}

// 动画（motion 的 JS 动画、CSS 过渡）都落定之后再截图。
async function settle(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 600)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(300)
  await advanceClock(ctx.page, 200)
}

// 上游线上页面偶尔（约 1/4 的加载）把一开始就挂着的编辑条留在 opacity 0：进场动画没有启动，动画列表是空的，推进假时钟也不会动，
// 直到下一次重新渲染（输入一个字）才出现。这是上游的偶发问题，不是组件的行为（我们这边的编辑条总是 opacity 1）。
// 只在上游、只在这种情况下，输入再删掉一个字来触发一次重新渲染，让两边从同一个静止状态开始。
async function unstickUpstreamBar(ctx: StepContext): Promise<void> {
  if (ctx.side !== 'upstream')
    return
  const opacity = await bar(ctx).first().evaluate(el => getComputedStyle(el).opacity)
  if (opacity !== '0')
    return
  await input(ctx).focus()
  await ctx.type('x')
  await ctx.key('Backspace')
  await blur(ctx)
  await settle(ctx)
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
    return el.getAttribute('aria-label') ?? el.textContent?.trim().replace(/\s+/g, ' ') ?? el.tagName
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

async function expectBar(ctx: StepContext, shown: boolean): Promise<void> {
  const count = await bar(ctx).count()
  if ((count > 0) !== shown)
    throw new Error(`编辑条应该${shown ? '在' : '不在'}（${ctx.side}）`)
}

async function expectInput(ctx: StepContext): Promise<void> {
  if (await input(ctx).count() === 0)
    throw new Error(`应该在输入状态（${ctx.side}）`)
}

async function expectDisabled(target: Locator, expected: boolean, side: string): Promise<void> {
  if (await target.isDisabled() !== expected)
    throw new Error(`按钮应该${expected ? '禁用' : '可用'}（${side}）`)
}

// 每 50ms 推进一次直到条件成立。
async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 20_000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

// 审阅状态：Accept 在（离开的 Skip 层靠 Web Animations 淡出，假时钟下不会自己走完，由 settle 里的 finishAnimations 结束）。
async function untilReview(ctx: StepContext): Promise<void> {
  await advanceUntil(ctx, async () => (await accept(ctx).count()) > 0, 'Accept')
}

async function reviewSettled(ctx: StepContext): Promise<void> {
  await untilReview(ctx)
  await settle(ctx)
}

// 用 Range 选中某一段里的一段文字；selectionchange 触发后 450ms 捕获。
async function selectText(ctx: StepContext, para: number, snippet: string): Promise<void> {
  await ctx.root.evaluate((root, args) => {
    const p = root.querySelectorAll('[data-para]')[args.para]
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
    const nodes: Text[] = []
    for (let n = walker.nextNode(); n; n = walker.nextNode())
      nodes.push(n as Text)
    const full = nodes.map(n => n.data).join('')
    const from = full.indexOf(args.snippet)
    if (from < 0)
      throw new Error(`段落里找不到 ${args.snippet}`)
    const locate = (offset: number): { node: Text, at: number } => {
      let seen = 0
      for (const node of nodes) {
        if (offset <= seen + node.data.length)
          return { node, at: offset - seen }
        seen += node.data.length
      }
      throw new Error('偏移超出')
    }
    const a = locate(from)
    const b = locate(from + args.snippet.length)
    getSelection()!.setBaseAndExtent(a.node, a.at, b.node, b.at)
  }, { para, snippet })
  await ctx.page.waitForTimeout(100)
}

async function captured(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 500)
  await advanceUntil(ctx, async () => (await bar(ctx).count()) > 0, '编辑条', 3000)
  await settle(ctx)
}

// 双击一个词：pointerup 立刻捕获这个词。
async function doubleClickWord(ctx: StepContext, para: number, word: string): Promise<void> {
  const point = await ctx.root.evaluate((root, args) => {
    const p = root.querySelectorAll('[data-para]')[args.para]
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const at = (n as Text).data.indexOf(args.word)
      if (at >= 0) {
        const range = document.createRange()
        range.setStart(n, at)
        range.setEnd(n, at + args.word.length)
        const rect = range.getBoundingClientRect()
        return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
      }
    }
    throw new Error(`段落里找不到 ${args.word}`)
  }, { para, word })
  await ctx.page.mouse.dblclick(point.x, point.y)
  await park(ctx)
  await advanceClock(ctx.page, 100)
}

// 选一句、点快捷动作，走到审阅。
async function selectAndRun(ctx: StepContext, para: number, snippet: string, action: string): Promise<void> {
  await selectText(ctx, para, snippet)
  await captured(ctx)
  await ctx.click(button(ctx, action))
}

const SUPPORT = 'Support should reach out to anyone who\'s account has more then three seats.'

export default defineSteps([
  { name: 'rest', run: async (ctx) => {
    await settle(ctx)
    await expectBar(ctx, true)
    await unstickUpstreamBar(ctx)
    await expectInput(ctx)
  } },

  // 悬停、聚焦：四个快捷动作和输入框、Rewrite 按钮。
  { name: 'hover-action', run: async (ctx) => {
    await hoverSettled(ctx, button(ctx, 'Shorter'))
  } },
  { name: 'focus-action', run: async (ctx) => {
    await focusVisible(ctx, button(ctx, 'Clearer'))
    await expectActive(ctx, 'Clearer')
  } },
  { name: 'hover-rewrite-disabled', run: async (ctx) => {
    await blur(ctx)
    await expectDisabled(button(ctx, 'Rewrite'), true, ctx.side)
    await ctx.hover(button(ctx, 'Rewrite'))
    await settle(ctx)
  } },
  { name: 'input-focus', run: async (ctx) => {
    await park(ctx)
    await input(ctx).focus()
    await settle(ctx)
    await expectActive(ctx, 'Tell AI how to edit the selection')
  } },
  { name: 'typed', run: async (ctx) => {
    await ctx.type('Make it shorter')
    await settle(ctx)
    await expectDisabled(button(ctx, 'Rewrite'), false, ctx.side)
  } },
  { name: 'hover-rewrite', run: async (ctx) => {
    await hoverSettled(ctx, button(ctx, 'Rewrite'))
  } },
  { name: 'focus-rewrite', run: async (ctx) => {
    await park(ctx)
    await input(ctx).focus()
    await ctx.key('Tab')
    await settle(ctx)
    await expectActive(ctx, 'Rewrite')
  } },

  // Enter 提交：流式写入（info），写完是审阅状态，焦点落在 Accept 上。
  { name: 'submit-mid', run: async (ctx) => {
    await input(ctx).focus()
    await ctx.key('Enter')
    await advanceClock(ctx.page, 300)
  }, check: 'info' },
  { name: 'submit-late', run: async (ctx) => {
    await advanceClock(ctx.page, 500)
  }, check: 'info' },
  { name: 'review', run: async (ctx) => {
    await reviewSettled(ctx)
    await expectText(ctx, 'Make it shorter')
    await expectActive(ctx, /^Accept/)
  } },
  { name: 'hover-accept', run: async (ctx) => {
    await hoverSettled(ctx, accept(ctx))
  } },
  { name: 'hover-discard', run: async (ctx) => {
    await hoverSettled(ctx, button(ctx, 'Discard'))
  } },
  { name: 'hover-again', run: async (ctx) => {
    await hoverSettled(ctx, button(ctx, 'Try again'))
  } },
  { name: 'focus-discard', run: async (ctx) => {
    await focusVisible(ctx, button(ctx, 'Discard'))
    await expectActive(ctx, 'Discard')
  } },
  { name: 'focus-again', run: async (ctx) => {
    await focusVisible(ctx, button(ctx, 'Try again'))
    await expectActive(ctx, 'Try again')
  } },
  { name: 'focus-accept', run: async (ctx) => {
    await focusVisible(ctx, accept(ctx))
    await expectActive(ctx, /^Accept/)
  } },

  // Try again：第二个版本（1/2 → 2/2），再写一遍。
  { name: 'again-mid', run: async (ctx) => {
    await ctx.click(button(ctx, 'Try again'))
    await advanceClock(ctx.page, 300)
  }, check: 'info' },
  { name: 'again', run: async (ctx) => {
    await park(ctx)
    await reviewSettled(ctx)
    await expectText(ctx, '2/2')
    await expectActive(ctx, /^Accept/)
  } },
  { name: 'hover-prev', run: async (ctx) => {
    await hoverSettled(ctx, button(ctx, 'Previous version'))
  } },
  { name: 'focus-prev', run: async (ctx) => {
    await focusVisible(ctx, button(ctx, 'Previous version'))
    await expectActive(ctx, 'Previous version')
  } },
  { name: 'hover-next-disabled', run: async (ctx) => {
    await expectDisabled(button(ctx, 'Next version'), true, ctx.side)
    await hoverSettled(ctx, button(ctx, 'Next version'))
  } },
  { name: 'prev', run: async (ctx) => {
    await ctx.click(button(ctx, 'Previous version'))
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, '1/2')
  } },
  { name: 'hover-prev-disabled', run: async (ctx) => {
    await expectDisabled(button(ctx, 'Previous version'), true, ctx.side)
    await hoverSettled(ctx, button(ctx, 'Previous version'))
  } },
  { name: 'focus-next', run: async (ctx) => {
    await focusVisible(ctx, button(ctx, 'Next version'))
    await expectActive(ctx, 'Next version')
  } },
  { name: 'next', run: async (ctx) => {
    await ctx.click(button(ctx, 'Next version'))
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, '2/2')
  } },
  // 第三次 Try again 回到手写的第一个版本：已经有了，直接显示，不再流式。
  { name: 'again-seen', run: async (ctx) => {
    await ctx.click(button(ctx, 'Try again'))
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, '1/2')
  } },

  // Escape 在审阅状态是 Discard：加的词淡出、划掉的词恢复，再回到没有选中。
  { name: 'escape-review-mid', run: async (ctx) => {
    await accept(ctx).focus()
    await ctx.key('Escape')
    await advanceClock(ctx.page, 80)
  }, check: 'info' },
  { name: 'escape-review', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
    await expectBar(ctx, false)
  } },

  // 用 Range 选一句：450ms 之后捕获，输入框拿到焦点。
  { name: 'selecting', run: async (ctx) => {
    await blur(ctx)
    await selectText(ctx, 0, 'really excited to share that the new billing dashboard')
    // 假时钟不动：450ms 的捕获定时器还没走，页面上只有原生的选区高亮。
    await expectBar(ctx, false)
  } },
  { name: 'selected', run: async (ctx) => {
    await captured(ctx)
    await expectActive(ctx, 'Tell AI how to edit the selection')
  } },
  // Escape 在输入状态：取消选中。
  { name: 'escape-prompt', run: async (ctx) => {
    await ctx.key('Escape')
    await park(ctx)
    await settle(ctx)
    await expectBar(ctx, false)
  } },

  // 双击一个词：pointerup 立刻捕获，这是最后一段，卡片下面留出 132px 放编辑条。
  { name: 'dblclick-select', run: async (ctx) => {
    await doubleClickWord(ctx, 2, 'questions')
    await captured(ctx)
    await expectInput(ctx)
  } },
  // 一个词没有可改的：Already reads well，Accept 禁用，焦点在 Discard。
  { name: 'unchanged', run: async (ctx) => {
    await ctx.click(button(ctx, 'Fix grammar'))
    await park(ctx)
    await reviewSettled(ctx)
    await expectText(ctx, 'Already reads well')
    await expectDisabled(accept(ctx), true, ctx.side)
    await expectActive(ctx, 'Discard')
  } },
  { name: 'hover-accept-disabled', run: async (ctx) => {
    await hoverSettled(ctx, accept(ctx))
  } },
  { name: 'discard-click', run: async (ctx) => {
    await ctx.click(button(ctx, 'Discard'))
    await park(ctx)
    await settle(ctx)
    await expectBar(ctx, false)
  } },

  // 点外面：输入状态下取消选中。
  { name: 'click-away-select', run: async (ctx) => {
    await selectText(ctx, 1, SUPPORT)
    await captured(ctx)
    await expectBar(ctx, true)
  } },
  { name: 'click-away', run: async (ctx) => {
    await ctx.page.mouse.click(2, 2)
    await settle(ctx)
    await expectBar(ctx, false)
  } },

  // 流式写入中：Skip 立刻写完；Escape 回到输入状态。
  { name: 'streaming-mid', run: async (ctx) => {
    await selectAndRun(ctx, 1, SUPPORT, 'Shorter')
    await park(ctx)
    await advanceClock(ctx.page, 150)
    await expectActive(ctx, /^Skip/)
  }, check: 'info' },
  { name: 'streaming-hover-skip', run: async (ctx) => {
    await ctx.hover(ctx.root.locator('button', { hasText: 'Skip' }))
    await advanceClock(ctx.page, 50)
  }, check: 'info' },
  { name: 'streaming-focus-skip', run: async (ctx) => {
    await park(ctx)
    await ctx.key('Shift')
    await advanceClock(ctx.page, 50)
  }, check: 'info' },
  { name: 'skip', run: async (ctx) => {
    await ctx.click(ctx.root.locator('button', { hasText: 'Skip' }))
    await park(ctx)
    await reviewSettled(ctx)
    await expectActive(ctx, /^Accept/)
  } },
  { name: 'escape-streaming-select', run: async (ctx) => {
    await ctx.key('Escape')
    await advanceClock(ctx.page, 300)
    await settle(ctx)
    await selectAndRun(ctx, 1, SUPPORT, 'Clearer')
    await park(ctx)
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'escape-streaming', run: async (ctx) => {
    await ctx.key('Escape')
    await park(ctx)
    await settle(ctx)
    await expectBar(ctx, true)
    await expectInput(ctx)
  } },

  // 点 Rewrite 按钮提交（上面用的是 Enter）。
  { name: 'rewrite-button', run: async (ctx) => {
    await input(ctx).focus()
    await ctx.type('friendlier please')
    await ctx.click(button(ctx, 'Rewrite'))
    await park(ctx)
    await reviewSettled(ctx)
    await expectText(ctx, 'friendlier please')
  } },

  // 接受（点击）：划掉的词先淡出，180ms 后文字换成新的，新文字闪一下绿色再落定。
  { name: 'accept-mid', run: async (ctx) => {
    await ctx.click(accept(ctx))
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'accept-flash', run: async (ctx) => {
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'accept-flash-fading', run: async (ctx) => {
    await advanceClock(ctx.page, 500)
  }, check: 'info' },
  { name: 'accepted', run: async (ctx) => {
    await park(ctx)
    await advanceClock(ctx.page, 1500)
    await settle(ctx)
    await expectBar(ctx, false)
    await expectText(ctx, 'Support will check in with')
  } },

  // 接受（快捷键）：互斥的另一条分支，文字已经改过，重新打开演示。
  { name: 'accept-shortcut', fresh: true, run: async (ctx) => {
    await settle(ctx)
    await unstickUpstreamBar(ctx)
    await ctx.click(button(ctx, 'Friendlier'))
    await park(ctx)
    await reviewSettled(ctx)
    await ctx.key('ControlOrMeta+Enter')
    await advanceClock(ctx.page, 1500)
    await settle(ctx)
    await expectBar(ctx, false)
    await expectText(ctx, 'Heads up')
  } },
])
