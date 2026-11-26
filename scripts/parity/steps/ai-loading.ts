import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示是自己循环的：每 750ms 多一行日志，四个步骤共 11 行，11250ms 全部完成并折叠，停 3200ms 后从头再来。
// 起点取第一行日志出现的那一刻（组件第一次状态变化之后才有 .font-mono）：假时钟在加载期间暂停，推进到这一刻对两边都是 t=0。
// upstreamCss：registry/a11y-adjustments.json 里 ai-loading 的每一处改动，用同样的颜色套到上游上。
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const text = (selector: string, color: string): string => `${selector} { color: ${color} !important; }`

export const options = defineStepOptions({
  syncStart: {
    ready: async ({ root }) => (await root.locator('.font-mono').count()) > 0,
  },
  upstreamCss: [
    // 亮色文字：用时、“· N steps”、待办步骤名、步骤用时、行号
    text(`${L} button > span.text-zinc-400`, ZINC_500),
    text(`${L} p.text-zinc-400`, ZINC_500),
    text(`${L} span.ml-auto.text-zinc-400`, ZINC_500),
    text(`${L} span.w-4.text-zinc-300`, ZINC_500),
    // 暗色文字
    text(`${D} button > span.dark\\:text-zinc-500`, ZINC_400),
    text(`${D} p.dark\\:text-zinc-500`, ZINC_400),
    text(`${D} span.ml-auto.dark\\:text-zinc-500`, ZINC_400),
    text(`${D} span.w-4.dark\\:text-zinc-600`, ZINC_400),
    // 标题按钮的聚焦环
    `${L} button.focus-visible\\:ring-zinc-400\\/40:focus-visible { --tw-ring-color: ${ZINC_500} !important; }`,
    `${D} button.focus-visible\\:ring-zinc-400\\/40:focus-visible { --tw-ring-color: ${ZINC_400} !important; }`,
  ].join('\n'),
})

const header = (ctx: StepContext) => ctx.root.getByRole('button', { name: /./ }).first()
const title = (ctx: StepContext, text: string) => ctx.root.locator(`output:text-is("${text}")`)
const logLines = (ctx: StepContext) => ctx.root.locator('.font-mono > div > div')

// 每次推进 50ms 直到条件成立：步骤跟着状态走，不靠累计的时间。
async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 16_000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

async function untilTitle(ctx: StepContext, text: string): Promise<void> {
  await advanceUntil(ctx, async () => (await title(ctx, text).count()) > 0, text)
}

async function untilLines(ctx: StepContext, count: number): Promise<void> {
  await advanceUntil(ctx, async () => (await logLines(ctx).count()) === count, `${count} 行日志`)
}

// 进出场、对勾、折叠都是有终点的动画，先 finish；循环的波浪和转圈由截图时的 animations: 'disabled' 处理。
// 悬停和聚焦环的过渡走真实时间，所以再等一会儿。
async function settle(ctx: StepContext): Promise<void> {
  // 高度动画（折叠、展开）motion/react 在假时钟下有时停在中途，所以多等真实时间让它的结束回调跑完。
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(500)
  await advanceClock(ctx.page, 300)
}

function toTitle(text: string) {
  return async (ctx: StepContext): Promise<void> => {
    await untilTitle(ctx, text)
    await settle(ctx)
  }
}

// 指针停到演示容器里的空白处。
async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

// 聚焦后按一下 Shift，focus-visible 才会出现。
async function focusHeader(ctx: StepContext): Promise<void> {
  await park(ctx)
  await header(ctx).focus()
  await ctx.key('Shift')
  await settle(ctx)
}

async function expectExpanded(ctx: StepContext, expected: boolean): Promise<void> {
  const value = await header(ctx).getAttribute('aria-expanded')
  if (value !== String(expected))
    throw new Error(`aria-expanded 应该是 ${expected}，实际 ${value}（${ctx.side}）`)
}

export default defineSteps([
  // 第一行日志刚出现的那一刻，等进场动画走完。
  { name: 'rest', run: settle },
  { name: 'hover-header', run: async (ctx) => {
    await ctx.hover(header(ctx))
    await settle(ctx)
  } },
  { name: 'focus-header', run: focusHeader },
  // 日志滚动：第四行进来，最上面一行滑出，上端渐隐。
  { name: 'search-log-full', run: async (ctx) => {
    await park(ctx)
    await untilLines(ctx, 4)
    await settle(ctx)
  } },
  // 第一步完成：对勾描出来，导轨填上，右边出现用时。
  { name: 'read-running', run: toTitle('Reading 4 sources') },
  { name: 'read-log-full', run: async (ctx) => {
    await untilLines(ctx, 3)
    await settle(ctx)
  } },
  { name: 'compare-running', run: toTitle('Comparing approaches') },
  { name: 'write-running', run: toTitle('Writing the summary') },
  { name: 'write-log', run: async (ctx) => {
    await untilLines(ctx, 1)
    await settle(ctx)
  } },
  // 全部完成：列表折叠，标题变成 “Worked for …”，带步骤数。
  { name: 'all-done-collapsed', run: async (ctx) => {
    await untilTitle(ctx, 'Worked for 11s')
    await settle(ctx)
    await expectExpanded(ctx, false)
  } },
  { name: 'hover-done-header', run: async (ctx) => {
    await ctx.hover(header(ctx))
    await settle(ctx)
  } },
  { name: 'focus-done-header', run: focusHeader },
  { name: 'reopen-done', run: async (ctx) => {
    await ctx.click(header(ctx))
    await settle(ctx)
    await expectExpanded(ctx, true)
  } },
  { name: 'collapse-done', run: async (ctx) => {
    await ctx.click(header(ctx))
    await settle(ctx)
    await expectExpanded(ctx, false)
  } },
  // 停 3200ms 后重新开始：用时清零，列表重新展开，步骤回到待办。
  { name: 'loop-restart', run: async (ctx) => {
    await park(ctx)
    await untilTitle(ctx, 'Searching the web')
    await settle(ctx)
    await expectExpanded(ctx, true)
  } },
  // 键盘：Enter、Space 折叠和展开（运行中也可以）。
  { name: 'key-enter-collapses', run: async (ctx) => {
    await header(ctx).focus()
    await ctx.key('Enter')
    await settle(ctx)
    await expectExpanded(ctx, false)
  } },
  { name: 'key-space-expands', run: async (ctx) => {
    await ctx.key('Space')
    await settle(ctx)
    await expectExpanded(ctx, true)
  } },
  // 折叠的时候演示照样往下走，展开时是当前的进度。
  { name: 'collapsed-while-running', run: async (ctx) => {
    await ctx.key('Enter')
    await advanceClock(ctx.page, 2000)
    await settle(ctx)
  } },
  { name: 'expand-later', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx)
  } },
])
