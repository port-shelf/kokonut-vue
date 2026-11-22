import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const ZINC_300 = 'oklch(87.1% 0.006 286.286)'

// 演示卡片（含 232px 高的 toaster）加上容器 32px 的内边距，比默认的 400 高：卡片约 475px，取 540。
// upstreamCss：把 a11y-adjustments.json 里记录的 promise-toast 对比度调整套到上游上，比较只看这些有意改动以外的部分
// （“fails once” 小字、“Toasts land here”、关闭按钮的 X 图标、三处聚焦环）。
export const options = defineStepOptions({
  box: { height: 540 },
  upstreamCss: `
    html:not(.dark) .preview-surface span.ml-auto.text-zinc-400 { color: ${ZINC_600} !important; }
    html.dark .preview-surface span.ml-auto.dark\\:text-zinc-500 { color: ${ZINC_300} !important; }
    html:not(.dark) .preview-surface p.pointer-events-none.text-zinc-400 { color: ${ZINC_500} !important; }
    html.dark .preview-surface p.pointer-events-none.dark\\:text-zinc-500 { color: ${ZINC_400} !important; }
    html:not(.dark) .preview-surface button[aria-label="Dismiss"]:not(:hover) { color: ${ZINC_500} !important; }
    html:not(.dark) .preview-surface .focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_500} !important; }
    html.dark .preview-surface .focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_400} !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态会累积。
// 演示的三个任务：Publish site（数到 24，1.8 秒，成功后带 Undo，撤销 0.9 秒）、Invite Maya（第一次 1.26 秒后失败，再试 1.8 秒成功）、Export CSV（数到 1284，1.8 秒）。
// 成功的 toast 5 秒后自己消失（展开、标签页隐藏时暂停）；失败的不会自己消失。所有时间都按假时钟算。
// toast 的进出场、弹簧、过渡都是 motion 动画：每个步骤末尾 settle。

const task = (root: Locator, name: RegExp): Locator => root.getByRole('button', { name })
const section = (root: Locator): Locator => root.locator('section[aria-label="Notifications"]')
const frontToast = (root: Locator): Locator => section(root).locator('li').first()
const dismissButtons = (root: Locator): Locator => section(root).getByRole('button', { name: 'Dismiss' })

async function settle({ page }: StepContext, ms = 600): Promise<void> {
  await advanceClock(page, ms)
  await finishAnimations(page)
  await page.waitForTimeout(300)
}

// 指针停在演示卡片外的空白处（容器的 32px 内边距里）：toaster 不会被悬停。
async function park({ page, root }: StepContext): Promise<void> {
  const box = await root.boundingBox()
  if (!box)
    throw new Error('找不到容器')
  await page.mouse.move(box.x + 10, box.y + 10)
}

function start(name: RegExp, wait = 0) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(task(ctx.root, name))
    await park(ctx)
    if (wait)
      await settle(ctx, wait)
  }
}

function press(name: string, wait = 300) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(section(ctx.root).getByRole('button', { name, exact: true }).first())
    await park(ctx)
    await settle(ctx, wait)
  }
}

function hoverToasts(wait: number) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.hover(frontToast(ctx.root))
    await settle(ctx, wait)
  }
}

async function activeTag({ page }: StepContext): Promise<string> {
  return page.evaluate(() => `${document.activeElement?.tagName}:${document.activeElement?.getAttribute('aria-label') ?? ''}`)
}

async function setTabHidden({ page }: StepContext, hidden: boolean): Promise<void> {
  await page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
}

export default defineSteps([
  { name: 'rest' },
  // Publish site：toast 从下方滑入，圈在转。
  { name: 'publish-start', run: start(/^Publish site/), advance: 100, check: 'info' },
  // 数到一半：标题下面是 “Building n of 24 pages”，底边的细线在长。
  { name: 'publish-counting', run: async ctx => settle(ctx, 700) },
  // 完成：圈合上，对勾画出来，出现带倒计时圈的 Undo。
  { name: 'publish-landed', run: async ctx => settle(ctx, 1500) },
  // 点 Undo：变回加载态 “Reverting”。
  { name: 'undo-pressed', run: press('Undo', 300) },
  { name: 'undo-done', run: async ctx => settle(ctx, 800) },
  // 没人碰：5 秒后这条 toast 自己漂走（收起时计时不暂停）。
  { name: 'expire-collapsed', run: async ctx => settle(ctx, 5200) },
  // Invite Maya：第一次失败，出现 Retry。
  { name: 'invite-error', run: start(/^Invite Maya/, 1500) },
  { name: 'retry-pressed', run: press('Retry', 300) },
  { name: 'invite-sent', run: async ctx => settle(ctx, 1800) },
  // 悬停时计时暂停：8 秒后还在，也不再带 Undo（这个任务没有）。
  { name: 'pause-hover', run: hoverToasts(8000) },
  // 移开后继续走。
  { name: 'resume-leave', run: async (ctx) => {
    await park(ctx)
    await settle(ctx, 2000)
  } },
  { name: 'expire-after-resume', run: async ctx => settle(ctx, 3500) },
  // 标签页在后台时计时也暂停。
  { name: 'export-landed', run: start(/^Export CSV/, 2100) },
  { name: 'tab-hidden', run: async (ctx) => {
    await setTabHidden(ctx, true)
    await settle(ctx, 7000)
  } },
  { name: 'tab-visible', run: async (ctx) => {
    await setTabHidden(ctx, false)
    await settle(ctx, 2500)
  } },
  { name: 'tab-expired', run: async ctx => settle(ctx, 3000) },
  // 叠起来：四条 toast，最旧的第四条（Invite，之后会失败）在可见的三条之外，透明。
  { name: 'stack-four', run: async (ctx) => {
    await ctx.click(task(ctx.root, /^Invite Maya/))
    await advanceClock(ctx.page, 100)
    await ctx.click(task(ctx.root, /^Publish site/))
    await advanceClock(ctx.page, 100)
    await ctx.click(task(ctx.root, /^Export CSV/))
    await advanceClock(ctx.page, 100)
    await ctx.click(task(ctx.root, /^Publish site/))
    await park(ctx)
    await settle(ctx, 300)
  } },
  // 悬停：扇形展开（中途帧）。
  { name: 'expand-mid', run: async (ctx) => {
    await ctx.hover(frontToast(ctx.root))
    await advanceClock(ctx.page, 80)
  }, check: 'info' },
  { name: 'expanded', run: async ctx => settle(ctx, 300) },
  // 展开着，各自完成：Invite 失败带 Retry，两条 Publish 带 Undo，Export 成功；计时暂停，Undo 的圈是满的。
  { name: 'expanded-landed', run: async ctx => settle(ctx, 2500) },
  { name: 'collapse-leave', run: async (ctx) => {
    await park(ctx)
    await settle(ctx, 400)
  } },
  // 键盘聚焦也会展开。先按一下键让浏览器进入键盘模式，聚焦环才显示。
  { name: 'focus-expand', run: async (ctx) => {
    await ctx.key('Shift')
    await dismissButtons(ctx.root).first().focus()
    await settle(ctx, 400)
  } },
  // Tab 到下一条 toast 的关闭按钮（我们这边曾经先停在状态圈的 SVG 上：motion-v 给每个 motion 元素挂 focus 监听，Chrome 因此把 SVG 当成 Tab 停靠点）。
  { name: 'focus-move', run: async (ctx) => {
    await ctx.key('Tab')
    await settle(ctx, 300)
    const tag = await activeTag(ctx)
    if (tag !== 'BUTTON:Dismiss')
      throw new Error(`Tab 之后焦点应该在关闭按钮上，实际 ${tag}（${ctx.side}）`)
  } },
  // 焦点在 toast 里按 Esc：这条被关掉，焦点掉到 body；展开状态两边都留着（React 的 onBlur 在元素卸载时不触发）。
  { name: 'focus-escape', run: async (ctx) => {
    await ctx.key('Escape')
    await settle(ctx, 400)
    const tag = await activeTag(ctx)
    if (tag !== 'BODY:')
      throw new Error(`Esc 之后焦点应该在 body，实际 ${tag}（${ctx.side}）`)
  } },
  // 移进再移出，收起。
  { name: 'leave-collapse', run: async (ctx) => {
    await ctx.hover(frontToast(ctx.root))
    await advanceClock(ctx.page, 100)
    await park(ctx)
    await settle(ctx, 400)
  } },
  // 点关闭按钮：这条向下淡出，后面的补上来；焦点在 body 之外的按钮上时，先聚焦再 Enter。
  { name: 'focus-dismiss-enter', run: async (ctx) => {
    await ctx.key('Shift')
    await dismissButtons(ctx.root).first().focus()
    await ctx.key('Enter')
    await settle(ctx, 400)
    const tag = await activeTag(ctx)
    if (tag !== 'BODY:')
      throw new Error(`Enter 关掉之后焦点应该在 body，实际 ${tag}（${ctx.side}）`)
  } },
  { name: 'leave-again', run: async (ctx) => {
    await ctx.hover(frontToast(ctx.root))
    await advanceClock(ctx.page, 100)
    await park(ctx)
    await settle(ctx, 400)
  } },
  // 向右拖出去：超过 100px 松手就被甩走。
  { name: 'swipe-release', run: async (ctx) => {
    await ctx.drag(frontToast(ctx.root), 160, 0, { frames: 10, frameMs: 40 })
    await advanceClock(ctx.page, 80)
  }, check: 'info' },
  { name: 'swipe-gone', run: async (ctx) => {
    await park(ctx)
    await settle(ctx, 500)
  } },
  // 拖得不够远：松手后弹回。松手前停几帧，释放速度是 0。
  { name: 'swipe-short', run: async (ctx) => {
    await ctx.drag(frontToast(ctx.root), 60, 0, { frames: 10, frameMs: 40, release: false })
    await ctx.page.waitForTimeout(250)
    await ctx.up()
    await park(ctx)
    await settle(ctx, 600)
  } },
  // 点关闭按钮。
  { name: 'dismiss-click', run: async ctx => press('Dismiss', 500)(ctx) },
  // 都没了：“Toasts land here” 淡入。
  { name: 'empty-again', run: async ctx => settle(ctx, 1000) },
])
