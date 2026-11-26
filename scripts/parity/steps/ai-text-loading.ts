import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示每 1500ms 换一个词：Thinking... → Processing... → Analyzing... → Computing... → Almost... → 回到 Thinking...。
// 起点取第一次换词（Processing... 出现）的那一刻：假时钟在加载期间暂停，推进到这一刻对两边都是 t=0。
// 这里的定位只用 count()，不会等元素出现；字母各是一个 span，所以按词容器的文字过滤。
const word = (ctx: StepContext, text: string) => ctx.root.locator('span.whitespace-pre', { hasText: text })

// upstreamCss：registry/a11y-adjustments.json 里 ai-text-loading 的改动（showElapsed 的用时文字，演示默认不显示，这里只是保持一致）。
export const options = defineStepOptions({
  syncStart: {
    ready: async ({ root }) => (await root.locator('span.whitespace-pre', { hasText: 'Processing...' }).count()) > 0,
    // 每 1500ms 换词，默认的 3000ms 正好是换词瞬间；取第二个词落定之后。
    staticMs: 3750,
  },
  upstreamCss: [
    'html:not(.dark) .preview-surface output > span.text-neutral-400.tabular-nums { color: oklch(55.6% 0 0) !important; }',
    'html.dark .preview-surface output > span.dark\\:text-neutral-500.tabular-nums { color: oklch(70.8% 0 0) !important; }',
  ].join('\n'),
})

// 每次推进 50ms 直到这个词是唯一的词（旧词的退场结束、已从 DOM 里移除）：步骤跟着状态走，不靠累计的时间。
async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 12_000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

async function untilWord(ctx: StepContext, text: string): Promise<void> {
  await advanceUntil(ctx, async () => (await word(ctx, text).count()) > 0, text)
}

// 进场、退场都是有终点的动画，先 finish；循环的波浪由截图时的 animations: 'disabled' 处理。
// 退场的旧词在 finish 之后才从 DOM 里移除，所以多等一会儿真实时间。
async function settle(ctx: StepContext): Promise<void> {
  // 字母错开升起（staggerChildren）和弹出的位移是 JS 动画，由假时钟驱动：先推进 700ms 让它们走完（下一次换词在 1500ms 后）。
  await advanceClock(ctx.page, 700)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(300)
  await advanceClock(ctx.page, 100)
}

function toWord(text: string) {
  return async (ctx: StepContext): Promise<void> => {
    await untilWord(ctx, text)
    await settle(ctx)
  }
}

export default defineSteps([
  { name: 'rest-processing', run: settle },
  { name: 'analyzing', run: toWord('Analyzing...') },
  { name: 'computing', run: toWord('Computing...') },
  { name: 'almost', run: toWord('Almost...') },
  // 绕回开头：索引取模，回到 Thinking...。
  { name: 'loop-thinking', run: toWord('Thinking...') },
  { name: 'loop-processing-again', run: toWord('Processing...') },
  // 换词的中途：旧词上飘并虚化，新词的字母一个个错开升起。时间点取决于两边的渲染时机，所以只看看，不卡数字。
  { name: 'swap-mid', check: 'info', run: async (ctx) => {
    await untilWord(ctx, 'Analyzing...')
    await advanceClock(ctx.page, 100)
  } },
  { name: 'swap-mid-late', check: 'info', run: async (ctx) => {
    await advanceClock(ctx.page, 100)
  } },
])
