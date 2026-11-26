import type { StepContext } from '../step.ts'
import { Buffer } from 'node:buffer'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// registry/a11y-adjustments.json 里 ai-input-search 的每一处改动，用同样的颜色套到上游上。
// Tools 菜单传送到 body，所以菜单里的选择器从 [role="menu"] 出发。
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const LM = 'html:not(.dark) [role="menu"]'
const DM = 'html.dark [role="menu"]'
const black = (n: number): string => `color-mix(in oklab, #000 ${n}%, transparent)`
const white = (n: number): string => `color-mix(in oklab, #fff ${n}%, transparent)`
const text = (selector: string, color: string): string => `${selector} { color: ${color} !important; }`
const ring = (selector: string, color: string): string => `${selector} { --tw-ring-color: ${color} !important; }`
const placeholder = (selector: string, color: string): string => `${selector}::placeholder { color: ${color} !important; }`

export const options = defineStepOptions({
  upstreamCss: [
    // 亮色文字
    text(`${L} .text-black\\/40.tabular-nums`, black(60)),
    text(`${L} kbd.text-black\\/50`, black(60)),
    text(`${L} .block.truncate.text-black\\/45`, black(55)),
    text(`${L} .block.truncate > .text-black\\/35`, black(55)),
    text(`${L} .shrink-0.text-black\\/35.tabular-nums`, black(60)),
    text(`${L} .hidden.shrink-0.text-black\\/40`, black(60)),
    text(`${L} .w-5.shrink-0.text-black\\/30`, black(60)),
    text(`${LM} .text-black\\/40`, black(60)),
    text(`${LM} kbd.text-black\\/30`, black(60)),
    // 上游的 hover:text-black 要保留，所以不盖悬停时。
    text(`${L} button.size-6.text-black\\/40:not(:hover)`, black(50)),
    placeholder(`${L} textarea.placeholder\\:text-black\\/35`, black(55)),
    // 暗色文字
    text(`${D} .dark\\:text-white\\/40.tabular-nums`, white(60)),
    text(`${D} kbd.dark\\:text-white\\/50`, white(60)),
    text(`${D} .block.truncate > .dark\\:text-white\\/35`, white(50)),
    text(`${D} .shrink-0.dark\\:text-white\\/35.tabular-nums`, white(60)),
    text(`${D} .hidden.shrink-0.dark\\:text-white\\/40`, white(60)),
    text(`${D} .w-5.shrink-0.dark\\:text-white\\/30`, white(60)),
    text(`${DM} .dark\\:text-white\\/40`, white(60)),
    text(`${DM} kbd.dark\\:text-white\\/30`, white(60)),
    placeholder(`${D} textarea.dark\\:placeholder\\:text-white\\/35`, white(50)),
    // 聚焦环
    ring(`${L} .focus-visible\\:ring-black\\/20:focus-visible`, black(50)),
    ring(`${L} .focus-visible\\:ring-black\\/15:focus-visible`, black(50)),
    ring(`${L} .has-\\[textarea\\:focus-visible\\]\\:ring-black\\/20:has(textarea:focus-visible)`, black(50)),
    ring(`${D} .dark\\:focus-visible\\:ring-white\\/20:focus-visible`, white(40)),
    ring(`${D} .dark\\:focus-visible\\:ring-white\\/25:focus-visible`, white(40)),
    ring(`${D} .h-6.dark\\:focus-visible\\:ring-white\\/30:focus-visible`, white(50)),
    ring(`${D} .h-8.dark\\:focus-visible\\:ring-white\\/30:focus-visible`, white(40)),
    ring(`${D} .dark\\:has-\\[textarea\\:focus-visible\\]\\:ring-white\\/25:has(textarea:focus-visible)`, white(40)),
  ].join('\n'),
})

const textbox = (ctx: StepContext) => ctx.root.getByRole('textbox')
const button = (ctx: StepContext, name: string | RegExp) => ctx.root.getByRole('button', { name })

// 悬停和聚焦的底色走 CSS 过渡（真实时间），截图前多等一会儿。
async function settle(ctx: StepContext): Promise<void> {
  await ctx.page.waitForTimeout(300)
  await advanceClock(ctx.page, 100)
}

async function hoverOn(ctx: StepContext, name: string | RegExp): Promise<void> {
  await ctx.hover(button(ctx, name))
  await settle(ctx)
}

// 聚焦后按 Shift，focus-visible 才会出现。
async function focusOn(ctx: StepContext, name: string | RegExp): Promise<void> {
  await ctx.page.mouse.move(2, 2)
  const target = button(ctx, name)
  await target.waitFor()
  await target.focus()
  await ctx.key('Shift')
  await settle(ctx)
}

async function settleAnimations(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 600)
  await finishAnimations(ctx.page)
}

async function openTools(ctx: StepContext): Promise<void> {
  await ctx.click(button(ctx, /^(Tools|Tool:)/))
}

// 菜单传送到 body，演示容器（720×400，层级最高）会挡住落在它上面的鼠标点击，所以菜单里一律用键盘选。
async function openMenuAt(ctx: StepContext, trigger: string | RegExp): Promise<void> {
  await ctx.click(button(ctx, trigger))
  await ctx.page.waitForTimeout(400)
  await advanceClock(ctx.page, 400)
}

async function pickTool(ctx: StepContext, digit: string): Promise<void> {
  await openMenuAt(ctx, /^(Tools|Tool:)/)
  await ctx.key(digit)
  await settleAnimations(ctx)
}

async function arrowsEnter(ctx: StepContext, downs: number): Promise<void> {
  for (let i = 0; i < downs; i++) {
    await ctx.key('ArrowDown')
    await advanceClock(ctx.page, 100)
  }
  await ctx.key('Enter')
  await settleAnimations(ctx)
}

async function ask(ctx: StepContext, text: string): Promise<void> {
  await ctx.click(textbox(ctx))
  await ctx.type(text)
  await ctx.key('Enter')
}

async function attachFiles(ctx: StepContext): Promise<void> {
  await ctx.root.locator('input[type=file]').setInputFiles([
    { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('notes') },
    { name: 'budget-2026-final-version.csv', mimeType: 'text/csv', buffer: Buffer.from('a,b') },
  ])
  await settleAnimations(ctx)
}

export default defineSteps([
  { name: 'rest' },
  { name: 'hover-change', run: ctx => hoverOn(ctx, /^Change/) },
  { name: 'hover-attach', run: ctx => hoverOn(ctx, 'Attach files') },
  { name: 'hover-tools', run: ctx => hoverOn(ctx, /^Tool:/) },
  { name: 'hover-remove', run: ctx => hoverOn(ctx, /^Remove Browse/) },
  { name: 'hover-model', run: ctx => hoverOn(ctx, /^Model:/) },
  { name: 'focus-change', run: ctx => focusOn(ctx, /^Change/) },
  { name: 'focus-attach', run: ctx => focusOn(ctx, 'Attach files') },
  { name: 'focus-tools', run: ctx => focusOn(ctx, /^Tool:/) },
  { name: 'focus-remove', run: ctx => focusOn(ctx, /^Remove Browse/) },
  { name: 'focus-model', run: ctx => focusOn(ctx, /^Model:/) },
  { name: 'type', run: async (ctx) => {
    await ctx.click(textbox(ctx))
    await ctx.type('Why do APIs rate limit?')
    await settleAnimations(ctx)
  } },
  { name: 'hover-ask', run: ctx => hoverOn(ctx, 'Ask') },
  { name: 'focus-ask', run: ctx => focusOn(ctx, 'Ask') },
  { name: 'grow', run: async (ctx) => {
    // 前一步把焦点留在 Ask 键上（Enter 会提交），先回到输入框末尾。
    await ctx.click(textbox(ctx))
    await ctx.key('ControlOrMeta+End')
    for (const line of ['one', 'two', 'three']) {
      await ctx.key('Shift+Enter')
      await ctx.type(line)
    }
    await settleAnimations(ctx)
  } },
  { name: 'clear', run: async (ctx) => {
    await ctx.click(textbox(ctx))
    await ctx.key('ControlOrMeta+a')
    await ctx.key('Backspace')
    await settleAnimations(ctx)
  } },
  // Tools 菜单传送到 body，要截整个页面。
  { name: 'slash-opens-tools', run: async (ctx) => {
    await ctx.click(textbox(ctx))
    await ctx.key('/')
    await settleAnimations(ctx)
  }, capture: 'viewport' },
  { name: 'key-2-picks-investigate', run: async (ctx) => {
    await ctx.key('2')
    await settleAnimations(ctx)
  } },
  { name: 'tools-menu-click', run: async (ctx) => {
    await openTools(ctx)
    await settleAnimations(ctx)
  }, capture: 'viewport' },
  { name: 'tools-menu-escape', run: async (ctx) => {
    await ctx.key('Escape')
    await settleAnimations(ctx)
  } },
  { name: 'remove-tool-x', run: async (ctx) => {
    await ctx.click(button(ctx, /^Remove Investigate/))
    await settleAnimations(ctx)
  } },
  { name: 'pick-visual-by-arrows-enter', run: async (ctx) => {
    await openMenuAt(ctx, /^(Tools|Tool:)/)
    await arrowsEnter(ctx, 3)
  } },
  { name: 'backspace-removes-tool', run: async (ctx) => {
    await ctx.click(textbox(ctx))
    await ctx.key('Backspace')
    await settleAnimations(ctx)
  } },
  { name: 'model-menu-open', run: async (ctx) => {
    await ctx.click(button(ctx, /^Model:/))
    await settleAnimations(ctx)
  }, capture: 'viewport' },
  { name: 'model-menu-select', run: ctx => arrowsEnter(ctx, 3) },
  { name: 'files-attached', run: attachFiles },
  { name: 'focus-file-x', run: ctx => focusOn(ctx, /^Remove notes/) },
  // 留下的那张 chip 的布局动画：motion/react 在假时钟下停在中途（上游偏 4px），info；下一步等够久后 strict。
  { name: 'file-removed', run: async (ctx) => {
    await ctx.click(button(ctx, /^Remove notes/))
    await settleAnimations(ctx)
  }, check: 'info' },
  { name: 'file-removed-settled', run: async (ctx) => {
    await ctx.page.waitForTimeout(1000)
    await advanceClock(ctx.page, 2000)
    await finishAnimations(ctx.page)
  } },
  { name: 'file-removed-last', run: async (ctx) => {
    await ctx.click(button(ctx, /^Remove budget/))
    await settleAnimations(ctx)
  } },
  // 浏览：500ms 后开始读来源，每 260ms 一个，共 5 个，再等 700ms 结束。
  { name: 'browse-submit', run: async (ctx) => {
    await pickTool(ctx, '1')
    await ask(ctx, 'rate limiting')
  }, advance: 150, check: 'info' },
  { name: 'browse-first-source', advance: 500, check: 'info' },
  { name: 'browse-reading', advance: 800, check: 'info' },
  { name: 'browse-done', run: async (ctx) => {
    await advanceClock(ctx.page, 1500)
    await settleAnimations(ctx)
  } },
  { name: 'hover-sources', run: ctx => hoverOn(ctx, /^Sources/) },
  { name: 'focus-sources', run: ctx => focusOn(ctx, /^Sources/) },
  { name: 'sources-open', run: async (ctx) => {
    await ctx.click(button(ctx, /^Sources/))
    await settleAnimations(ctx)
  } },
  { name: 'sources-hide', run: async (ctx) => {
    await ctx.click(button(ctx, /^Hide/))
    await settleAnimations(ctx)
  } },
  // 没有 tool：只等 1600ms。
  { name: 'no-tool-run', run: async (ctx) => {
    await ctx.click(button(ctx, /^Remove Browse/))
    await ask(ctx, 'plain question')
    await advanceClock(ctx.page, 300)
  }, check: 'info' },
  { name: 'no-tool-done', run: async (ctx) => {
    await advanceClock(ctx.page, 2500)
    await settleAnimations(ctx)
  } },
  { name: 'tool-run-visual', run: async (ctx) => {
    await pickTool(ctx, '3')
    await ask(ctx, 'a cover')
    await advanceClock(ctx.page, 600)
    await finishAnimations(ctx.page)
  } },
  { name: 'tool-run-visual-done', run: async (ctx) => {
    await advanceClock(ctx.page, 2000)
    await settleAnimations(ctx)
  } },
  // Esc 中途停止。
  { name: 'stop-by-escape', run: async (ctx) => {
    await pickTool(ctx, '1')
    await ask(ctx, 'stop me')
    await advanceClock(ctx.page, 1300)
    await finishAnimations(ctx.page)
    await ctx.key('Escape')
    await settleAnimations(ctx)
  } },
  { name: 'stopped-sources-open', run: async (ctx) => {
    await ctx.click(button(ctx, /^Sources/))
    await settleAnimations(ctx)
  } },
  { name: 'stop-by-button', run: async (ctx) => {
    await ctx.click(textbox(ctx))
    await ctx.type('again')
    await ctx.key('Enter')
    await advanceClock(ctx.page, 1000)
    await finishAnimations(ctx.page)
    await ctx.click(button(ctx, 'Stop'))
    await settleAnimations(ctx)
  } },
  // Investigate 每天 3 次：用完后从输入框上消失，菜单里锁住。
  { name: 'investigate-run-1', run: async (ctx) => {
    await pickTool(ctx, '2')
    await ask(ctx, 'deep one')
    await advanceClock(ctx.page, 4000)
    await settleAnimations(ctx)
  } },
  { name: 'investigate-run-2', run: async (ctx) => {
    await ask(ctx, 'deep two')
    await advanceClock(ctx.page, 4000)
    await settleAnimations(ctx)
  } },
  { name: 'investigate-run-3', run: async (ctx) => {
    await ask(ctx, 'deep three')
    await advanceClock(ctx.page, 4000)
    await settleAnimations(ctx)
  } },
  { name: 'investigate-spent-menu', run: async (ctx) => {
    await openTools(ctx)
    await settleAnimations(ctx)
  }, capture: 'viewport' },
  { name: 'spent-key-ignored', run: async (ctx) => {
    await ctx.key('2')
    await settleAnimations(ctx)
  }, capture: 'viewport' },
])
