import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示是一个 520px 高的盒子，加上容器 32px 的内边距：552。
// upstreamCss：把 a11y-adjustments.json 里记录的 3 处对比度调整套到上游上，比较只看这些有意改动以外的部分：
// 文章顶部的小字；还没读到的刻度线（读过的、当前的刻度颜色没改，所以排除 passed / current）；亮色下的焦点环。
export const options = defineStepOptions({
  box: { height: 552 },
  upstreamCss: `
    html:not(.dark) .preview-surface p.text-xs.text-zinc-400 { color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface p.text-xs.dark\\:text-zinc-500 { color: oklch(70.5% 0.015 286.067) !important; }
    html:not(.dark) .preview-surface nav button:not([data-state=current]):not([data-state=passed]) > span.bg-zinc-300 { background-color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface nav button:not([data-state=current]):not([data-state=passed]) > span.dark\\:bg-zinc-700 { background-color: oklch(55.2% 0.016 285.938) !important; }
    html:not(.dark) .preview-surface button.focus-visible\\:ring-zinc-400:focus-visible,
    html:not(.dark) .preview-surface [role=region].focus-visible\\:ring-zinc-400:focus-visible { --tw-ring-color: oklch(55.2% 0.016 285.938) !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态会累积。
// 滚动事件和 ResizeObserver 走真实时间，而组件的 rAF（绘制、跳转的缓动）和 900ms 的名字闪现走假时钟：
// 改完滚动位置先等一小段真实时间让滚动事件发出，再推进假时钟，最后等 CSS 过渡（名字的淡入淡出、刻度变色）走完。

const box = (root: Locator): Locator => root.getByRole('region', { name: 'Article' })
const rail = (root: Locator): Locator => root.getByRole('navigation', { name: 'Sections' }).locator('div').first()
const tick = (root: Locator, name: string): Locator => root.getByRole('button', { name, exact: true })

async function settle({ page }: StepContext): Promise<void> {
  await page.waitForTimeout(200)
  await advanceClock(page, 800)
  await page.waitForTimeout(200)
  await advanceClock(page, 1500)
  await finishAnimations(page)
  await page.waitForTimeout(300)
}

// 指针停在文章左边的空白处（不在刻度条上）。
async function park(ctx: StepContext): Promise<void> {
  const b = await box(ctx.root).boundingBox()
  if (!b)
    throw new Error('找不到文章框')
  await ctx.page.mouse.move(b.x + 12, b.y + 260)
}

async function center(locator: Locator): Promise<{ x: number, y: number }> {
  const b = await locator.boundingBox()
  if (!b)
    throw new Error('找不到元素的位置')
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}

async function parkAndSettle(ctx: StepContext): Promise<void> {
  await park(ctx)
  await settle(ctx)
}

async function pressEnd(ctx: StepContext): Promise<void> {
  await ctx.key('End')
  await ctx.page.waitForTimeout(900)
  await settle(ctx)
  await expectFocus(ctx, 'Article')
}

function hoverTick(name: string) {
  return async (ctx: StepContext): Promise<void> => {
    const p = await center(tick(ctx.root, name))
    await ctx.page.mouse.move(p.x, p.y)
    await settle(ctx)
  }
}

function clickTick(name: string) {
  return async (ctx: StepContext): Promise<void> => {
    const p = await center(tick(ctx.root, name))
    await ctx.page.mouse.move(p.x, p.y)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
    await settle(ctx)
  }
}

// 把文章框滚到总行程的 fraction 处（程序滚动）。
function scrollToFraction(fraction: number) {
  return async (ctx: StepContext): Promise<void> => {
    await park(ctx)
    await box(ctx.root).evaluate((el, f) => {
      el.scrollTop = f * (el.scrollHeight - el.clientHeight)
    }, fraction)
    await settle(ctx)
  }
}

// 滚轮：指针在文章上，真实的滚轮事件，之后等浏览器自己的平滑滚动走完。
function wheel(dy: number) {
  return async (ctx: StepContext): Promise<void> => {
    await park(ctx)
    await ctx.page.mouse.wheel(0, dy)
    await ctx.page.waitForTimeout(900)
    await settle(ctx)
  }
}

// 刻度条上 y（相对刻度条顶部）处的坐标。
async function railAt(ctx: StepContext, y: number): Promise<{ x: number, y: number }> {
  const b = await rail(ctx.root).boundingBox()
  if (!b)
    throw new Error('找不到刻度条')
  return { x: b.x + b.width - 6, y: b.y + y }
}

// 在刻度条上按下，分帧拖到 toY；松手前在原地停约 14 个真实帧，让两边的松手速度都是 0。
function dragRail(fromY: number, toY: number) {
  return async (ctx: StepContext): Promise<void> => {
    const start = await railAt(ctx, fromY)
    const end = await railAt(ctx, toY)
    await ctx.page.mouse.move(start.x, start.y)
    await ctx.page.mouse.down()
    const frames = 8
    for (let i = 1; i <= frames; i++) {
      await ctx.page.mouse.move(start.x, start.y + ((end.y - start.y) * i) / frames)
      await advanceClock(ctx.page, 40)
      await ctx.page.waitForTimeout(20)
    }
    for (let i = 0; i < 14; i++) {
      await ctx.page.mouse.move(end.x, end.y)
      await ctx.page.waitForTimeout(20)
    }
    await settle(ctx)
  }
}

async function release(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.up()
  await settle(ctx)
}

function clickRail(y: number) {
  return async (ctx: StepContext): Promise<void> => {
    const p = await railAt(ctx, y)
    await ctx.page.mouse.move(p.x, p.y)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
    await settle(ctx)
  }
}

// 两边的焦点必须在同一个元素上：按 aria-label 比较。
async function expectFocus(ctx: StepContext, expected: string): Promise<void> {
  const found = await ctx.page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName)
  if (found !== expected)
    throw new Error(`${ctx.side} 的焦点在 ${found}，应该在 ${expected}`)
}

function focusTick(name: string) {
  return async (ctx: StepContext): Promise<void> => {
    await park(ctx)
    await tick(ctx.root, name).focus()
    await settle(ctx)
    await expectFocus(ctx, name)
  }
}

function keys(list: string[], focus: string, realWait = 0) {
  return async (ctx: StepContext): Promise<void> => {
    for (const key of list) {
      await ctx.key(key)
      await ctx.page.waitForTimeout(realWait)
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx)
    await expectFocus(ctx, focus)
  }
}

export default defineSteps([
  { name: 'rest', run: async ({ page }) => advanceClock(page, 100) },

  // 悬停在刻度上：名字浮出来，附近的刻度像 dock 一样变长。
  { name: 'hover-tick-tokens', run: hoverTick('Tokens') },
  { name: 'hover-tick-restraint', run: hoverTick('Restraint') },
  // 指针离开刻度条：名字淡出，刻度回到原长。
  { name: 'hover-leave', run: parkAndSettle },

  // 点刻度：缓动滚到那一节，读过的刻度变深，当前的变蓝。
  { name: 'click-tick-components', run: clickTick('Components') },
  { name: 'click-tick-components-parked', run: parkAndSettle },
  // 点刻度之间的空隙：跳到最近的一个。
  { name: 'click-rail-gap', run: clickRail(60) },

  // 程序滚动到几个位置。
  { name: 'scroll-programmatic-top', run: scrollToFraction(0) },
  { name: 'scroll-programmatic-middle', run: scrollToFraction(0.45) },
  { name: 'scroll-programmatic-end', run: scrollToFraction(1) },
  // 滚轮。
  { name: 'wheel-up-400', run: wheel(-400) },
  { name: 'wheel-up-300', run: wheel(-300) },
  { name: 'wheel-down-700', run: wheel(700) },

  // 拖刻度条：按住时页面跟着刻度条走，名字跟着最近的刻度。
  { name: 'drag-scrub-held', run: dragRail(20, 150) },
  // 松手：离刻度够近（含惯性）就吸附过去，这里停在刻度条中段，松速为 0。
  { name: 'drag-release', run: release },
  { name: 'drag-scrub-to-top-held', run: dragRail(150, 0) },
  { name: 'drag-to-top-release', run: release },
  { name: 'drag-scrub-to-bottom-held', run: dragRail(0, 280) },
  { name: 'drag-to-bottom-release', run: release },
  { name: 'park-after-drag', run: parkAndSettle },

  // 键盘：焦点落在当前节的刻度上（名字浮出来、有焦点环），上下方向键在刻度间移动，Enter 跳到那一节。
  { name: 'keyboard-focus-tick', run: focusTick('What\'s next') },
  { name: 'keyboard-arrow-up-twice', run: keys(['ArrowUp', 'ArrowUp'], 'Accessibility') },
  { name: 'keyboard-enter-jump', run: keys(['Enter'], 'Accessibility') },
  { name: 'keyboard-arrow-down', run: keys(['ArrowDown'], 'Shipping') },
  // 回到最上面的刻度：方向键到头不再动。
  { name: 'keyboard-arrow-up-clamped', run: keys(Array.from<string>({ length: 12 }).fill('ArrowUp'), 'Building a component library') },
  { name: 'keyboard-enter-top', run: keys(['Enter'], 'Building a component library') },

  // 文章框自己能聚焦，键盘直接滚它。
  {
    name: 'keyboard-box-pagedown',
    run: async (ctx) => {
      await park(ctx)
      await box(ctx.root).focus()
      await ctx.key('PageDown')
      await ctx.page.waitForTimeout(900)
      await settle(ctx)
      await expectFocus(ctx, 'Article')
    },
  },
  { name: 'keyboard-box-end', run: pressEnd },
])
