import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示自己播放：挂载后一个词一个词写出整段回答（约 3 秒），写完 data-state 从 streaming 变 idle。
// 起点取第一个带替代词的按钮（“Sure”）出现的瞬间。选词后，选中词之前的保留，后面的重新写一遍（又是一次流式写入）。
// 面板在卡片里面（不传送），所以鼠标可以点选项。全部状态都能回到：Escape、Tab、点外面、再点同一个词、选同一项、Back to、Reset。

const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const ORANGE_700 = 'oklch(55.3% 0.195 38.402)'
const ORANGE_400 = 'oklch(75% 0.183 55.934)'
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const color = (selector: string, value: string): string => `${selector} { color: ${value} !important; }`
const ringColor = (selector: string, value: string): string => `${selector}:focus-visible { --tw-ring-color: ${value} !important; }`
const shadowRing = (selector: string, value: string): string => `${selector}:focus-visible { box-shadow: 0 0 0 2px ${value} !important; }`

export const options = defineStepOptions({
  // 卡片约 230px 高，面板从“30 minutes”那一行下面展开，约 140px。
  box: { height: 480 },
  // upstreamCss：registry/a11y-adjustments.json 里 ai-token-alternatives 的每一处改动，用同样的颜色套到上游上。
  upstreamCss: [
    // 词按钮和 Confidence 开关的聚焦环 orange-600/40 → 亮色 orange-700、暗色 orange-400
    ringColor(`${L} .focus-visible\\:ring-orange-600\\/40`, ORANGE_700),
    ringColor(`${D} .focus-visible\\:ring-orange-600\\/40`, ORANGE_400),
    // 开关关闭时的轨道 zinc-300 / zinc-600 → zinc-500
    `${L} [role="switch"] > span.bg-zinc-300 { background-color: ${ZINC_500} !important; }`,
    `${D} [role="switch"] > span.dark\\:bg-zinc-600 { background-color: ${ZINC_500} !important; }`,
    // 概率数字（亮色）zinc-500 → 600
    color(`${L} [role="option"] span.font-mono`, ZINC_600),
    // 选项的键盘聚焦加 2px 环
    shadowRing(`${L} [role="option"]`, ZINC_500),
    shadowRing(`${D} [role="option"]`, ZINC_400),
    // 芯片里划掉的原词：亮色 zinc-400 → 600，暗色 zinc-500 → 400
    color(`${L} span.line-through.text-zinc-400`, ZINC_600),
    color(`${D} span.line-through.dark\\:text-zinc-500`, ZINC_400),
    // × 图标（亮色）zinc-400 → 500；× 和 Reset 的聚焦环
    color(`${L} button[aria-label^="Back to"].text-zinc-400:not(:hover)`, ZINC_500),
    shadowRing(`${L} button[aria-label^="Back to"]`, ZINC_500),
    shadowRing(`${D} button[aria-label^="Back to"]`, ZINC_400),
    shadowRing(`${L} footer button.px-2`, ZINC_500),
    shadowRing(`${D} footer button.px-2`, ZINC_400),
  ].join('\n'),
  syncStart: {
    ready: async ({ root }) => (await root.locator('button[aria-haspopup="listbox"]').count()) > 0,
    // 写完整段要约 3 秒（上游 React 的渲染比定时器晚一点），取更大的值。
    staticMs: 8000,
  },
})

const word = (ctx: StepContext, text: string) => ctx.root.locator('button[aria-haspopup="listbox"]', { hasText: text })
const option = (ctx: StepContext, text: string) => ctx.root.locator('[role="option"]', { hasText: text })
const heatSwitch = (ctx: StepContext) => ctx.root.getByRole('switch')
const back = (ctx: StepContext, text: string) => ctx.root.getByRole('button', { name: `Back to ${text}`, exact: true })
const reset = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'Reset', exact: true })

// 等回答写完（data-state=idle），每 50ms 推进一次。
async function waitIdle(ctx: StepContext): Promise<void> {
  for (let i = 0; i < 400; i++) {
    if (await ctx.root.locator('[data-state="idle"]').count() > 0)
      return
    await advanceClock(ctx.page, 50)
  }
  throw new Error(`回答一直没写完（${ctx.side}）`)
}

// motion 的 JS 动画要推进假时钟；CSS 过渡由 finishAnimations 结束。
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

async function hoverSettled(ctx: StepContext, target: ReturnType<typeof word>): Promise<void> {
  await blur(ctx)
  await ctx.hover(target)
  await settle(ctx)
}

// 聚焦后按一下 Shift，focus-visible 才会出现。
async function focusVisible(ctx: StepContext, target: ReturnType<typeof word>): Promise<void> {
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
    if (el.getAttribute('role') === 'option')
      return `option:${el.querySelector('span')?.textContent?.trim()}`
    if (el.getAttribute('aria-haspopup') === 'listbox')
      return `word:${el.textContent?.trim()}`
    if (el.getAttribute('role') === 'switch')
      return 'switch'
    return el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.tagName
  })
}

async function expectActive(ctx: StepContext, expected: string): Promise<void> {
  const value = await active(ctx)
  if (value !== expected)
    throw new Error(`焦点应该在 ${expected}，实际 ${value}（${ctx.side}）`)
}

async function expectOpen(ctx: StepContext, expected: boolean): Promise<void> {
  const count = await ctx.root.getByRole('listbox').count()
  if ((count > 0) !== expected)
    throw new Error(`列表应该${expected ? '打开' : '收起'}，实际数量 ${count}（${ctx.side}）`)
}

async function expectText(ctx: StepContext, text: string, present = true): Promise<void> {
  const body = ((await ctx.root.locator('[data-state]').first().textContent()) ?? '').replace(/\s+/g, ' ')
  if (body.includes(text) !== present)
    throw new Error(`文字 “${text}” 应该${present ? '在' : '不在'}卡片里：${body}（${ctx.side}）`)
}

// 点击答案和页脚以外的空白：容器右上角。
async function clickOutside(ctx: StepContext): Promise<void> {
  const box = await ctx.root.boundingBox()
  if (!box)
    throw new Error(`找不到演示容器（${ctx.side}）`)
  await ctx.page.mouse.click(box.x + box.width - 12, box.y + 12)
}

export default defineSteps([
  // 第一个词出现的瞬间，回答还在写。
  { name: 'stream-mid', run: async (ctx) => {
    await advanceClock(ctx.page, 600)
  }, check: 'info' },
  // 写完：整段回答、四个虚线词、页脚提示 “Click a dotted word to swap it”。
  { name: 'rest', run: async (ctx) => {
    await settle(ctx)
    await expectText(ctx, 'Sure, Thursday works better for me, and it gives design a day to finish the flows.')
    await expectText(ctx, 'Click a dotted word to swap it')
  } },

  { name: 'hover-word', run: async (ctx) => {
    await hoverSettled(ctx, word(ctx, 'Thursday'))
  } },
  { name: 'focus-word', run: async (ctx) => {
    await focusVisible(ctx, word(ctx, 'Sure'))
    await expectActive(ctx, 'word:Sure')
  } },
  { name: 'hover-switch', run: async (ctx) => {
    await blur(ctx)
    await ctx.hover(heatSwitch(ctx))
    await settle(ctx)
  } },
  { name: 'focus-switch', run: async (ctx) => {
    await focusVisible(ctx, heatSwitch(ctx))
    await expectActive(ctx, 'switch')
  } },

  // Confidence：每个词按模型有多没把握染上橙色（design、flows、checklist、together 最深）。
  { name: 'heat-on', run: async (ctx) => {
    await ctx.click(heatSwitch(ctx))
    await park(ctx)
    await settle(ctx)
    if (await heatSwitch(ctx).getAttribute('aria-checked') !== 'true')
      throw new Error(`Confidence 应该打开（${ctx.side}）`)
  } },
  { name: 'heat-hover-word', run: async (ctx) => {
    await hoverSettled(ctx, word(ctx, '30 minutes'))
  } },
  { name: 'heat-off', run: async (ctx) => {
    await ctx.click(heatSwitch(ctx))
    await park(ctx)
    await settle(ctx)
    if (await heatSwitch(ctx).getAttribute('aria-checked') !== 'false')
      throw new Error(`Confidence 应该关闭（${ctx.side}）`)
  } },

  // 鼠标打开 “Thursday” 的备选词：缩放淡入（info），落定后选中项（对勾、橙色条）在最上面，焦点在它上面。
  { name: 'open-mouse-mid', run: async (ctx) => {
    await ctx.click(word(ctx, 'Thursday'))
    await advanceClock(ctx.page, 60)
  }, check: 'info' },
  { name: 'open-mouse', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
    await expectOpen(ctx, true)
    await expectActive(ctx, 'option:Thursday')
    if (await word(ctx, 'Thursday').getAttribute('aria-expanded') !== 'true')
      throw new Error(`按钮应该是展开状态（${ctx.side}）`)
  } },
  { name: 'hover-option', run: async (ctx) => {
    await ctx.hover(option(ctx, 'Friday'))
    await settle(ctx)
  } },
  // 方向键在选项之间移动（不选中），到头绕回。
  { name: 'key-down', run: async (ctx) => {
    await park(ctx)
    await ctx.key('Shift')
    await ctx.key('ArrowDown')
    await settle(ctx)
    await expectActive(ctx, 'option:Friday')
  } },
  { name: 'key-down-last', run: async (ctx) => {
    await ctx.key('ArrowDown')
    await settle(ctx)
    await expectActive(ctx, 'option:next Monday')
  } },
  { name: 'key-down-wrap', run: async (ctx) => {
    await ctx.key('ArrowDown')
    await settle(ctx)
    await expectActive(ctx, 'option:Thursday')
  } },
  { name: 'key-up-wrap', run: async (ctx) => {
    await ctx.key('ArrowUp')
    await settle(ctx)
    await expectActive(ctx, 'option:next Monday')
  } },
  // 再点同一个词：收起。
  { name: 'toggle-close', run: async (ctx) => {
    await ctx.click(word(ctx, 'Thursday'))
    await park(ctx)
    await settle(ctx)
    await expectOpen(ctx, false)
  } },

  // 鼠标选 “Friday”：列表收起，焦点回到词上；“Friday” 之前的保留，后面重新写（info），写完是 Friday 的理由，页脚出现一个芯片。
  { name: 'pick-mouse-mid', run: async (ctx) => {
    await ctx.click(word(ctx, 'Thursday'))
    await settle(ctx)
    await ctx.click(option(ctx, 'Friday'))
    await advanceClock(ctx.page, 400)
  }, check: 'info' },
  { name: 'pick-mouse', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
    await expectOpen(ctx, false)
    await expectActive(ctx, 'word:Friday')
    await expectText(ctx, 'Friday works better for me since the build lands Thursday night.')
    await expectText(ctx, 'ThursdayFriday')
  } },
  // 选过的词是橙色实线下划线。
  { name: 'hover-edited-word', run: async (ctx) => {
    await hoverSettled(ctx, word(ctx, 'Friday'))
  } },
  { name: 'hover-chip-x', run: async (ctx) => {
    await blur(ctx)
    await ctx.hover(back(ctx, 'Thursday'))
    await settle(ctx)
  } },
  { name: 'focus-chip-x', run: async (ctx) => {
    await focusVisible(ctx, back(ctx, 'Thursday'))
    await expectActive(ctx, 'Back to Thursday')
  } },

  // 键盘打开 “Sure”：Enter，焦点进到选中项；方向键移到 “Yes”，Enter 选中，焦点回到词上，两个芯片和 Reset。
  { name: 'key-open', run: async (ctx) => {
    await word(ctx, 'Sure').focus()
    await ctx.key('Shift')
    await ctx.key('Enter')
    await settle(ctx)
    await expectOpen(ctx, true)
    await expectActive(ctx, 'option:Sure')
  } },
  { name: 'key-down-yes', run: async (ctx) => {
    await ctx.key('ArrowDown')
    await settle(ctx)
    await expectActive(ctx, 'option:Yes')
  } },
  { name: 'key-pick-yes', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx)
    await expectOpen(ctx, false)
    await expectActive(ctx, 'word:Yes')
    await expectText(ctx, 'Yes, Friday works better for me')
  } },
  { name: 'hover-reset', run: async (ctx) => {
    await blur(ctx)
    await ctx.hover(reset(ctx))
    await settle(ctx)
  } },
  { name: 'focus-reset', run: async (ctx) => {
    await focusVisible(ctx, reset(ctx))
    await expectActive(ctx, 'Reset')
  } },
  // Reset：所有词回到模型原来写的，焦点到第一个改回来的词（“Yes” → “Sure”），整段重新写（info），写完页脚回到提示。
  { name: 'reset-mid', run: async (ctx) => {
    await ctx.click(reset(ctx))
    await park(ctx)
    await advanceClock(ctx.page, 400)
  }, check: 'info' },
  { name: 'reset', run: async (ctx) => {
    await settle(ctx)
    await expectActive(ctx, 'word:Sure')
    await expectText(ctx, 'Sure, Thursday works better for me, and it gives design a day to finish the flows.')
    await expectText(ctx, 'Click a dotted word to swap it')
  } },

  // 收起的几种方式：Escape（焦点回到词）、Tab（同样）、点外面（焦点不动）、选当前项（不改动，焦点回到词）。
  { name: 'escape-close', run: async (ctx) => {
    await blur(ctx)
    await word(ctx, '2pm').focus()
    await ctx.key('Shift')
    await ctx.key('Enter')
    await settle(ctx)
    await expectOpen(ctx, true)
    await expectActive(ctx, 'option:2pm')
    await ctx.key('Escape')
    await settle(ctx)
    await expectOpen(ctx, false)
    await expectActive(ctx, 'word:2pm')
  } },
  { name: 'tab-close', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx)
    await expectOpen(ctx, true)
    await ctx.key('Tab')
    await settle(ctx)
    await expectOpen(ctx, false)
    await expectActive(ctx, 'word:2pm')
  } },
  { name: 'outside-close', run: async (ctx) => {
    await ctx.click(word(ctx, '30 minutes'))
    await park(ctx)
    await settle(ctx)
    await expectOpen(ctx, true)
    await clickOutside(ctx)
    await settle(ctx)
    await expectOpen(ctx, false)
  } },
  // 选当前项（“30 minutes”）：什么都不改，页脚还是提示，焦点回到词上。
  { name: 'pick-current', run: async (ctx) => {
    await ctx.click(word(ctx, '30 minutes'))
    await settle(ctx)
    await ctx.click(option(ctx, '30 minutes'))
    await park(ctx)
    await settle(ctx)
    await expectOpen(ctx, false)
    await expectActive(ctx, 'word:30 minutes')
    await expectText(ctx, 'Click a dotted word to swap it')
  } },

  // 最后一个例子：选 “15 minutes” 之后结尾换成 “only go through the blockers.”，再用芯片上的 Back to 改回去。
  { name: 'pick-short', run: async (ctx) => {
    await ctx.click(word(ctx, '30 minutes'))
    await settle(ctx)
    await ctx.click(option(ctx, '15 minutes'))
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, 'and only go through the blockers.')
  } },
  { name: 'back-to', run: async (ctx) => {
    await ctx.click(back(ctx, '30 minutes'))
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, 'and walk through the launch checklist together.')
    await expectText(ctx, 'Click a dotted word to swap it')
    await expectActive(ctx, 'word:30 minutes')
  } },
])
