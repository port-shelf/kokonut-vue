import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示自己播放：可见后 320ms 写第一行，之后每 90ms 一行，共 19 行（3 个文件），写完出现 Reject all / Accept all。
// 起点取第一个文件行出现的瞬间（上游水合前只有 “Waiting for edits…”，不会被误判为就绪）。
// 流程 A：逐个文件决定（点击、键盘、撤销）→ Accept all → Replay；B、C 是 fresh 分支：Reject all、Accept all 后撤销一个。

const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const EMERALD_700 = 'oklch(50.8% 0.118 165.612)'
const RED_700 = 'oklch(50.5% 0.213 27.518)'
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const color = (selector: string, value: string): string => `${selector} { color: ${value} !important; }`
const ring = (selector: string, value: string): string => `${selector}:focus-visible { --tw-ring-color: ${value} !important; }`

export const options = defineStepOptions({
  // 三个文件全部展开时约 600px 高。
  box: { height: 640 },
  // upstreamCss：registry/a11y-adjustments.json 里 ai-diff-review 的每一处改动，用同样的颜色套到上游上。
  upstreamCss: [
    // 亮色：+N 的绿色（标题栏、文件行）、Accepted、Replay；标题栏的 −N（红色）
    color(`${L} .h-9 .font-mono span.text-emerald-600`, EMERALD_700),
    color(`${L} .h-9 .font-mono span.text-red-600`, RED_700),
    color(`${L} li .font-mono span.text-emerald-600`, EMERALD_700),
    color(`${L} li span.text-xs.text-emerald-600`, EMERALD_700),
    color(`${L} button.h-7.text-zinc-500:not(:hover)`, ZINC_600),
    // 亮色 zinc-400 文字：目录、被划掉的文件名、Reverted、Waiting for edits…
    color(`${L} li button span.font-mono > span.text-zinc-400`, ZINC_500),
    color(`${L} li button span.font-mono.text-zinc-400`, ZINC_500),
    color(`${L} li span.text-xs.text-zinc-400`, ZINC_500),
    color(`${L} li.text-zinc-400`, ZINC_500),
    // 暗色 zinc-500 文字
    color(`${D} li button span.font-mono > span.dark\\:text-zinc-500`, ZINC_400),
    color(`${D} li button span.font-mono.dark\\:text-zinc-500`, ZINC_400),
    color(`${D} li span.text-xs.dark\\:text-zinc-500`, ZINC_400),
    // 行号（亮色 zinc-400 → 600，暗色 zinc-600 → 400）和 +/− 记号（亮色 opacity-60 → 80）
    color(`${L} span.select-none.text-zinc-400`, ZINC_600),
    color(`${D} span.select-none.dark\\:text-zinc-600`, ZINC_400),
    `${L} span.select-none.opacity-60 { opacity: 0.8 !important; }`,
    // 展开箭头和 Reject / Accept / Undo 图标按钮（图形，亮色 zinc-400 → 500）
    color(`${L} li button svg.text-zinc-400`, ZINC_500),
    color(`${L} li button.rounded-full.text-zinc-400:not(:hover)`, ZINC_500),
    // 聚焦环：文件行（/40）、其余按钮（/50）两种模式；Accept all（/60）只改亮色
    ring(`${L} button.focus-visible\\:ring-zinc-400\\/40`, ZINC_500),
    ring(`${D} button.focus-visible\\:ring-zinc-400\\/40`, ZINC_400),
    ring(`${L} button.focus-visible\\:ring-zinc-400\\/50`, ZINC_500),
    ring(`${D} button.focus-visible\\:ring-zinc-400\\/50`, ZINC_400),
    ring(`${L} button.focus-visible\\:ring-zinc-400\\/60`, ZINC_500),
  ].join('\n'),
  syncStart: {
    ready: async ({ root }) => (await root.locator('li button[aria-controls]').count()) > 0,
    // 演示在可见（IntersectionObserver，真实时间送达）之后才开始写，写完要约 2 秒；3 秒的默认值偶尔让上游的最后一行还没出现。
    staticMs: 6000,
  },
})

const FILES = ['lib/validate.ts', 'app/checkout/form.tsx', 'app/checkout/form.test.ts']

const rowToggle = (ctx: StepContext, index: number) => ctx.root.locator('li button[aria-controls]').nth(index)
const acceptFile = (ctx: StepContext, index: number) => ctx.root.getByRole('button', { name: `Accept ${FILES[index]}`, exact: true })
const rejectFile = (ctx: StepContext, index: number) => ctx.root.getByRole('button', { name: `Reject ${FILES[index]}`, exact: true })
const undoFile = (ctx: StepContext, index: number) => ctx.root.getByRole('button', { name: `Undo for ${FILES[index]}`, exact: true })
const acceptAll = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'Accept all', exact: true })
const rejectAll = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'Reject all', exact: true })
const replay = (ctx: StepContext) => ctx.root.getByRole('button', { name: 'Replay', exact: true })

// 每次推进 50ms 直到条件成立：步骤跟着状态走，不靠累计的时间。
async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 12_000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

// 高度弹簧、blur、透明度都是 motion 的 JS 动画，要推进假时钟；finishAnimations 只管 Web Animations 和 CSS 过渡。
async function settle(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 1000)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(500)
  await advanceClock(ctx.page, 300)
}

async function toReview(ctx: StepContext): Promise<void> {
  await advanceUntil(ctx, async () => (await acceptAll(ctx).count()) > 0, 'Accept all 按钮')
  await settle(ctx)
}

async function toReplay(ctx: StepContext): Promise<void> {
  await advanceUntil(ctx, async () => (await replay(ctx).count()) > 0, 'Replay 按钮')
  await settle(ctx)
}

async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

// 悬停步骤先让上一步聚焦的按钮失焦，免得残留的聚焦环让步骤名说谎。
async function hoverSettled(ctx: StepContext, target: ReturnType<typeof acceptAll>): Promise<void> {
  await ctx.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await ctx.hover(target)
  await settle(ctx)
}

// 聚焦后按一下 Shift，focus-visible 才会出现。
async function focusVisible(ctx: StepContext, target: ReturnType<typeof acceptAll>): Promise<void> {
  await park(ctx)
  await target.focus()
  await ctx.key('Shift')
  await settle(ctx)
}

async function activeLabel(ctx: StepContext): Promise<string | null> {
  return ctx.page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim() ?? document.activeElement?.tagName ?? null)
}

async function expectActive(ctx: StepContext, expected: string): Promise<void> {
  const value = await activeLabel(ctx)
  if (value !== expected)
    throw new Error(`焦点应该在 ${expected}，实际 ${value}（${ctx.side}）`)
}

async function expectExpanded(ctx: StepContext, index: number, expected: boolean): Promise<void> {
  const value = await rowToggle(ctx, index).getAttribute('aria-expanded')
  if (value !== String(expected))
    throw new Error(`文件 ${index} 的 aria-expanded 应该是 ${expected}，实际 ${value}（${ctx.side}）`)
}

export default defineSteps([
  // 写入中：第一个文件的前几行，Editing files，按钮占位但不可见。
  { name: 'streaming-first-lines', run: async (ctx) => {
    await advanceClock(ctx.page, 250)
  }, check: 'info' },
  { name: 'streaming-second-file', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await ctx.root.locator('li button[aria-controls]').count()) >= 2, '第二个文件')
    await advanceClock(ctx.page, 200)
  }, check: 'info' },
  { name: 'streaming-third-file', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await ctx.root.locator('li button[aria-controls]').count()) >= 3, '第三个文件')
    await advanceClock(ctx.page, 300)
  }, check: 'info' },
  // 写完：标题 “3 files changed”，最后一个文件保持展开，出现 Reject all / Accept all。
  { name: 'rest', run: toReview },

  { name: 'hover-reject-all', run: async (ctx) => {
    await hoverSettled(ctx, rejectAll(ctx))
  } },
  { name: 'focus-reject-all', run: async (ctx) => {
    await focusVisible(ctx, rejectAll(ctx))
    await expectActive(ctx, 'Reject all')
  } },
  { name: 'hover-accept-all', run: async (ctx) => {
    await hoverSettled(ctx, acceptAll(ctx))
  } },
  { name: 'focus-accept-all', run: async (ctx) => {
    await focusVisible(ctx, acceptAll(ctx))
    await expectActive(ctx, 'Accept all')
  } },
  { name: 'hover-reject-file', run: async (ctx) => {
    await hoverSettled(ctx, rejectFile(ctx, 0))
  } },
  { name: 'focus-reject-file', run: async (ctx) => {
    await focusVisible(ctx, rejectFile(ctx, 0))
    await expectActive(ctx, `Reject ${FILES[0]}`)
  } },
  { name: 'hover-accept-file', run: async (ctx) => {
    await hoverSettled(ctx, acceptFile(ctx, 0))
  } },
  { name: 'focus-accept-file', run: async (ctx) => {
    await focusVisible(ctx, acceptFile(ctx, 0))
    await expectActive(ctx, `Accept ${FILES[0]}`)
  } },
  { name: 'focus-toggle', run: async (ctx) => {
    await focusVisible(ctx, rowToggle(ctx, 0))
  } },

  // 展开、收起：第三个文件默认展开，其余收起。
  { name: 'expand-first', run: async (ctx) => {
    await ctx.click(rowToggle(ctx, 0))
    await park(ctx)
    await settle(ctx)
    await expectExpanded(ctx, 0, true)
  } },
  { name: 'collapse-third', run: async (ctx) => {
    await ctx.click(rowToggle(ctx, 2))
    await park(ctx)
    await settle(ctx)
    await expectExpanded(ctx, 2, false)
  } },
  { name: 'expand-second', run: async (ctx) => {
    await ctx.click(rowToggle(ctx, 1))
    await park(ctx)
    await settle(ctx)
    await expectExpanded(ctx, 1, true)
  } },
  // 三个文件全部展开：整张卡最高的状态（约 600px）。
  { name: 'expand-third', run: async (ctx) => {
    await ctx.click(rowToggle(ctx, 2))
    await park(ctx)
    await settle(ctx)
    await expectExpanded(ctx, 2, true)
  } },

  // 拒绝第二个文件：划掉文件名，“Reverted”，焦点（鼠标点的）移到它的 Undo。
  { name: 'reject-second', run: async (ctx) => {
    await ctx.click(rejectFile(ctx, 1))
    await park(ctx)
    await settle(ctx)
    await expectActive(ctx, `Undo for ${FILES[1]}`)
  } },
  { name: 'hover-undo', run: async (ctx) => {
    await hoverSettled(ctx, undoFile(ctx, 1))
  } },
  { name: 'focus-undo', run: async (ctx) => {
    await focusVisible(ctx, undoFile(ctx, 1))
    await expectActive(ctx, `Undo for ${FILES[1]}`)
  } },
  // 键盘接受第一个文件：焦点移到它的 Undo。
  { name: 'key-accept-first', run: async (ctx) => {
    await acceptFile(ctx, 0).focus()
    await ctx.key('Shift')
    await ctx.key('Enter')
    await park(ctx)
    await settle(ctx)
    await expectActive(ctx, `Undo for ${FILES[0]}`)
  } },
  // 键盘撤销：回到待审，焦点移到 Accept。
  { name: 'key-undo-first', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx)
    await expectActive(ctx, `Accept ${FILES[0]}`)
  } },
  { name: 'accept-third', run: async (ctx) => {
    await ctx.click(acceptFile(ctx, 2))
    await park(ctx)
    await settle(ctx)
  } },
  // 只剩第一个文件待审：用键盘 Accept all，全部决定，标题 “2 of 3 kept”，焦点移到 Replay。
  { name: 'key-accept-all', run: async (ctx) => {
    await acceptAll(ctx).focus()
    await ctx.key('Shift')
    await ctx.key('Enter')
    await park(ctx)
    await toReplay(ctx)
    await expectActive(ctx, 'Replay')
  } },
  { name: 'hover-replay', run: async (ctx) => {
    await hoverSettled(ctx, replay(ctx))
  } },
  { name: 'focus-replay', run: async (ctx) => {
    await focusVisible(ctx, replay(ctx))
    await expectActive(ctx, 'Replay')
  } },
  // 重来：清空，Waiting for edits…，重新写入。
  { name: 'replay-click', run: async (ctx) => {
    await ctx.click(replay(ctx))
    await park(ctx)
    await advanceClock(ctx.page, 150)
  }, check: 'info' },
  { name: 'replay-streaming', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await ctx.root.locator('li button[aria-controls]').count()) >= 2, '第二个文件')
    await advanceClock(ctx.page, 200)
  }, check: 'info' },
  { name: 'replay-rest', run: toReview },

  // 分支 B：Reject all（鼠标），全部划掉，“0 of 3 kept”，焦点移到 Replay。
  { name: 'reject-all', fresh: true, run: async (ctx) => {
    await toReview(ctx)
    await ctx.click(rejectAll(ctx))
    await park(ctx)
    await toReplay(ctx)
    await expectActive(ctx, 'Replay')
  } },

  // 分支 C：Accept all（鼠标），“3 of 3 kept”，再撤销第二个文件：回到待审，标题和按钮恢复。
  { name: 'accept-all', fresh: true, run: async (ctx) => {
    await toReview(ctx)
    await ctx.click(acceptAll(ctx))
    await park(ctx)
    await toReplay(ctx)
    await expectActive(ctx, 'Replay')
  } },
  { name: 'undo-after-all', run: async (ctx) => {
    await ctx.click(undoFile(ctx, 1))
    await park(ctx)
    await settle(ctx)
    await expectActive(ctx, `Accept ${FILES[1]}`)
  } },
])
