import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示：邮件回复，文本框预填 “Hi Maya,\n\nThanks for the update on the ”。挂载后问一次（400ms 防抖 + 演示补全器 180–400ms 的随机延迟），
// 灰色建议 “launch timeline. ” 逐词淡入（每词 28ms 错开，180ms）。Tab 全收，→ 收一个词，Esc 收起，输入和建议一致的字母时建议缩短（不重新淡入），
// 输入不匹配的字母没有建议，光标不在末尾时建议隐藏。Math.random 只决定补全器的延迟，不决定文字；两边都用同一个种子，等 DOM 里出现建议再继续。
// 所有分支都在同一个文本框里来回：Backspace 回到能匹配的位置、End 回到末尾，不需要 fresh。

const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const color = (selector: string, value: string): string => `${selector} { color: ${value} !important; }`

export const options = defineStepOptions({
  // 卡片：邮件头 + 至少 128px 的文本框（建议很长时增高）+ 一排按钮，最长的建议折成 6 行，约 390px。
  box: { height: 480 },
  // upstreamCss：registry/a11y-adjustments.json 里 ai-autocomplete 的每一处改动，用同样的颜色套到上游上。
  upstreamCss: [
    // 建议的灰色文字和末尾的 Tab 提示：亮色 zinc-400 → 500，暗色 zinc-500 → 400
    color(`${L} [aria-hidden="true"] .text-zinc-400`, ZINC_500),
    color(`${D} [aria-hidden="true"] .dark\\:text-zinc-500`, ZINC_400),
    // To / Subject 标签
    color(`${L} span.w-14`, ZINC_500),
    color(`${D} span.w-14`, ZINC_400),
    // 占位文字
    `${L} textarea::placeholder { color: ${ZINC_500} !important; }`,
    `${D} textarea::placeholder { color: ${ZINC_400} !important; }`,
  ].join('\n'),
  syncStart: {
    // 水合完：上游的文本框上有 __reactFiber…，我们的有 Vue 挂事件时留下的 Symbol(_vei)。
    ready: async ({ root, side }) => {
      if (await root.locator('textarea').count() === 0)
        return false
      return root.locator('textarea').evaluateAll(
        (els, which) => els.some(el => which === 'upstream'
          ? Object.keys(el).some(key => key.startsWith('__reactFiber'))
          : Object.getOwnPropertySymbols(el).some(key => key.description === '_vei')),
        side,
      )
    },
  },
})

const area = (ctx: StepContext): Locator => ctx.root.getByRole('textbox', { name: 'Reply to Maya' })
const acceptButton = (ctx: StepContext): Locator => ctx.root.locator('button', { hasText: 'Accept' })
const wordButton = (ctx: StepContext): Locator => ctx.root.locator('button', { hasText: 'Word' })

const ghostWords = (ctx: StepContext): Promise<number> => ctx.root.locator('.ai-autocomplete-word').count()

async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

// 光标放到末尾：点文本框右下角（在最后一行的下方），光标落在文字末尾。键盘的 End / Cmd+End 在 macOS 和 Linux 上行为不同，不用。
async function caretToEnd(ctx: StepContext): Promise<void> {
  const box = await area(ctx).boundingBox()
  if (!box)
    throw new Error(`找不到文本框（${ctx.side}）`)
  await ctx.page.mouse.click(box.x + box.width - 8, box.y + box.height - 8)
  await park(ctx)
}

// 等建议出现：每 50ms 推进一次，看 DOM（防抖和随机延迟都在假时钟里，上游 React 的渲染晚一点，不能累加固定时间）。
async function waitGhost(ctx: StepContext): Promise<void> {
  for (let i = 0; i < 200; i++) {
    if (await ghostWords(ctx) > 0)
      return
    await advanceClock(ctx.page, 50)
  }
  throw new Error(`建议一直没出现（${ctx.side}）`)
}

// 没有建议：等过防抖和最长的延迟（400 + 400ms）还是没有。
async function expectNoGhost(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 1500)
  if (await ghostWords(ctx) !== 0)
    throw new Error(`不应该有建议（${ctx.side}）`)
}

// 淡入（CSS 动画，真实时间）结束后再截图，做两轮。
async function settle(ctx: StepContext): Promise<void> {
  for (let round = 0; round < 2; round++) {
    await advanceClock(ctx.page, 300)
    await finishAnimations(ctx.page)
    await ctx.page.waitForTimeout(200)
    await advanceClock(ctx.page, 100)
  }
}

async function value(ctx: StepContext): Promise<string> {
  return area(ctx).inputValue()
}

async function expectValue(ctx: StepContext, text: string): Promise<void> {
  const actual = await value(ctx)
  if (actual !== text)
    throw new Error(`文本框应该是 ${JSON.stringify(text)}，实际 ${JSON.stringify(actual)}（${ctx.side}）`)
}

async function expectFocused(ctx: StepContext): Promise<void> {
  const tag = await ctx.page.evaluate(() => `${document.activeElement?.tagName}:${document.activeElement?.getAttribute('aria-label')}`)
  if (tag !== 'TEXTAREA:Reply to Maya')
    throw new Error(`焦点应该在文本框，实际 ${tag}（${ctx.side}）`)
}

async function ghostText(ctx: StepContext): Promise<string> {
  const words = await ctx.root.locator('.ai-autocomplete-word').allTextContents()
  return words.join('').replace(/\s+/g, ' ').trim()
}

async function expectGhost(ctx: StepContext, text: string): Promise<void> {
  const actual = await ghostText(ctx)
  if (!actual.startsWith(text))
    throw new Error(`建议应该以 ${JSON.stringify(text)} 开头，实际 ${JSON.stringify(actual)}（${ctx.side}）`)
}

const START = 'Hi Maya,\n\nThanks for the update on the '

export default defineSteps([
  // 静止：文本框预填，挂载后的第一个建议 “launch timeline.” 已经淡入。
  { name: 'rest', run: async (ctx) => {
    await waitGhost(ctx)
    await settle(ctx)
    await expectValue(ctx, START)
    await expectGhost(ctx, 'launch timeline.')
  } },
  // 悬停 “Accept”：底色变浅灰。
  { name: 'hover-accept', run: async (ctx) => {
    await ctx.hover(acceptButton(ctx))
    await settle(ctx)
  } },
  // 聚焦文本框：没有环（outline-none），只有光标；光标放到末尾，建议还在。
  { name: 'focus', run: async (ctx) => {
    await caretToEnd(ctx)
    await settle(ctx)
    await expectFocused(ctx)
    await expectGhost(ctx, 'launch timeline.')
  } },
  // Tab 全收：建议变成正文，新的建议还在路上。
  { name: 'tab-accept-mid', run: async (ctx) => {
    await ctx.key('Tab')
    await advanceClock(ctx.page, 100)
    await expectValue(ctx, `${START}launch timeline. `)
    await expectFocused(ctx)
  }, check: 'info' },
  // 下一句 “Thursday works for me, …” 逐词淡入（中途）。
  { name: 'next-ghost-mid', run: async (ctx) => {
    await waitGhost(ctx)
  }, check: 'info' },
  { name: 'next-ghost', run: async (ctx) => {
    await settle(ctx)
    await expectGhost(ctx, 'Thursday works for me,')
  } },
  // → 收一个词：“Thursday ” 进了正文，建议缩短，不再问。
  { name: 'accept-word', run: async (ctx) => {
    await ctx.key('ArrowRight')
    await settle(ctx)
    await expectValue(ctx, `${START}launch timeline. Thursday `)
    await expectGhost(ctx, 'works for me,')
    await expectFocused(ctx)
  } },
  // 点 “Word” 按钮：同样收一个词，焦点仍在文本框。
  { name: 'click-word-button', run: async (ctx) => {
    await ctx.click(wordButton(ctx))
    await park(ctx)
    await settle(ctx)
    await expectValue(ctx, `${START}launch timeline. Thursday works `)
    await expectGhost(ctx, 'for me,')
    await expectFocused(ctx)
  } },
  // 接着打建议里的字母：建议被吃掉，没有重新淡入。
  { name: 'type-through', run: async (ctx) => {
    await ctx.type('for me')
    await settle(ctx)
    await expectValue(ctx, `${START}launch timeline. Thursday works for me`)
    await expectGhost(ctx, ', so let')
  } },
  // 打不匹配的字：建议清掉，问了也没有。
  { name: 'type-mismatch', run: async (ctx) => {
    await ctx.type(' zzz')
    await expectNoGhost(ctx)
    await settle(ctx)
  } },
  // 退格回到能匹配的位置：重新问，建议回来。
  { name: 'backspace-back', run: async (ctx) => {
    await ctx.key('Backspace')
    await ctx.key('Backspace')
    await ctx.key('Backspace')
    await ctx.key('Backspace')
    await waitGhost(ctx)
    await settle(ctx)
    await expectValue(ctx, `${START}launch timeline. Thursday works for me`)
    await expectGhost(ctx, ', so let')
  } },
  // 光标移离末尾：建议和按钮条隐藏（建议还在状态里）。
  { name: 'caret-away', run: async (ctx) => {
    await ctx.key('ArrowLeft')
    await settle(ctx)
    if (await ghostWords(ctx) !== 0)
      throw new Error(`光标不在末尾时不应该显示建议（${ctx.side}）`)
  } },
  // 光标回到末尾：建议回来。
  { name: 'caret-end', run: async (ctx) => {
    await caretToEnd(ctx)
    await settle(ctx)
    await expectGhost(ctx, ', so let')
  } },
  // Esc 收起建议。
  { name: 'escape-dismiss', run: async (ctx) => {
    await ctx.key('Escape')
    await expectNoGhost(ctx)
    await settle(ctx)
    await expectFocused(ctx)
  } },
  // 清空文本框：占位文字 “Start writing…”，没有建议。
  { name: 'cleared-placeholder', run: async (ctx) => {
    await ctx.key('ControlOrMeta+a')
    await ctx.key('Backspace')
    await expectNoGhost(ctx)
    await settle(ctx)
    await expectValue(ctx, '')
  } },
  // 打一句：句子末尾的建议 “side.”（后面是两个换行）。
  { name: 'sentence-end-ghost', run: async (ctx) => {
    await ctx.type('Let me know if anything changes on your')
    await waitGhost(ctx)
    await settle(ctx)
    await expectGhost(ctx, 'side.')
  } },
  // Tab 收下：正文以两个换行结尾，下一个建议是多行的 “Best,\nSam”。
  { name: 'multiline-ghost', run: async (ctx) => {
    await ctx.key('Tab')
    await waitGhost(ctx)
    await settle(ctx)
    await expectValue(ctx, 'Let me know if anything changes on your side.\n\n')
    await expectGhost(ctx, 'Best, Sam')
  } },
  // 点 “Accept” 按钮收下多行建议：正文是三段，没有后续建议。
  { name: 'click-accept-button', run: async (ctx) => {
    await ctx.click(acceptButton(ctx))
    await park(ctx)
    await expectNoGhost(ctx)
    await settle(ctx)
    await expectValue(ctx, 'Let me know if anything changes on your side.\n\nBest,\nSam')
    await expectFocused(ctx)
  } },
])
