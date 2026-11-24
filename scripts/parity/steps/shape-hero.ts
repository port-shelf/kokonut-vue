import type { Locator, Page } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 演示的最小高度是 720（min-h-[720px]），默认 400 的容器会裁掉。
// 形状在 IntersectionObserver 触发、字体就绪后才被摆放并显示（命令式写 visibility: visible），
// 以这一刻作为共同起点：物理用固定 1/120s 步长，由 rAF 的时间差推进，两边必须从同一帧开始。用 count 不等待。
// upstreamCss：a11y-adjustments.json 里记录的 “Topo” 胶囊白字对比度调整（orange-500 → orange-700）套到上游上。
export const options = defineStepOptions({
  box: { height: 720 },
  // 我们的页面在加载时就水合并摆放形状，盒子要在这之前就位，否则按的是盒子之前的宽度摆放，整堆都对不上。
  earlyBox: true,
  upstreamCss: `
    .preview-surface [data-shape].h-14.bg-orange-500 { background-color: oklch(55.3% 0.195 38.402) !important; }
  `,
  syncStart: {
    ready: async ({ root }) => (await root.locator('[data-shape][style*="visibility: visible"]').count()) > 0,
  },
})

const shape = (root: Locator, text: string): Locator => root.locator('[data-shape]', { hasText: text }).first()
const button = (root: Locator, name: string): Locator => root.getByRole('button', { name, exact: true })

async function center(target: Locator): Promise<{ x: number, y: number }> {
  const box = await target.boundingBox()
  if (!box)
    throw new Error('找不到元素')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function expectFocus(ctx: StepContext, text: string): Promise<void> {
  const active = await ctx.page.evaluate(() => document.activeElement?.textContent?.trim() ?? document.activeElement?.tagName ?? '')
  if (active !== text)
    throw new Error(`焦点在 “${active}”，应该在 “${text}”`)
}

// Chrome 把 pointermove 对齐到真实的渲染帧才派发，假时钟推进得比它快时，事件会落在不同的物理步里，
// 同一侧连跑两次也会不同（实测）。每次指针事件之后等约 40ms 真实时间，让事件先到，再让假时钟走一帧（16ms）。
async function frame(page: Page): Promise<void> {
  await page.waitForTimeout(40)
  await advanceClock(page, 16)
}

// 把指针从 from 走到 to（不松手）。
function pull(from: [number, number], to: [number, number], frames = 10) {
  return async ({ page }: StepContext): Promise<void> => {
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(from[0] + ((to[0] - from[0]) * i) / frames, from[1] + ((to[1] - from[1]) * i) / frames)
      await frame(page)
    }
  }
}

// 按住形状拖到 to，每帧之间假时钟走 16ms；不松手。
function grab(text: string, to: [number, number], frames = 10) {
  return async (ctx: StepContext): Promise<void> => {
    const from = await center(shape(ctx.root, text))
    await ctx.page.mouse.move(from.x, from.y)
    await ctx.page.mouse.down()
    await frame(ctx.page)
    await pull([from.x, from.y], to, frames)(ctx)
  }
}

async function release(page: Page): Promise<void> {
  await page.mouse.up()
  await page.waitForTimeout(40)
}

// 拖动和甩动是混沌的：形状被拽着穿过一堆互相卡住的形状，物理步里差 1/120s 的相位（上游和我们的开始时刻、
// 指针事件落在哪个物理步里）就会让整堆落成不同的样子；同一侧连跑两次也要加真实等待才一致。所以拖动和甩动
// 之后的状态都只记录（info）。不碰堆的操作（悬停、点击、聚焦、指针移出）放在拖动之前，堆还在静止状态，可以严格比较。
export default defineSteps([
  // 一个接一个从上面掉下来，中途帧只记录。
  { name: 'drop-in', advance: 700, check: 'info' },
  { name: 'rest', advance: 6000 },
  // 悬停在两个按钮上：颜色过渡走真实时间。
  { name: 'hover-browse', run: async (ctx) => {
    await ctx.hover(button(ctx.root, 'Browse components'))
    await ctx.page.waitForTimeout(400)
  }, advance: 100 },
  { name: 'hover-docs', run: async (ctx) => {
    await ctx.hover(button(ctx.root, 'Read the docs'))
    await ctx.page.waitForTimeout(400)
  }, advance: 100 },
  // 点击按钮：什么都不做，两边都应该一样。
  { name: 'click-browse', run: async (ctx) => {
    await ctx.click(button(ctx.root, 'Browse components'))
    await ctx.page.waitForTimeout(400)
  }, advance: 100 },
  // 点击标题：标题不接收指针，点击落到下面的图层，那里没有形状。
  { name: 'click-heading', run: async (ctx) => {
    const p = await center(ctx.root.locator('h2').first())
    await ctx.page.mouse.move(p.x, p.y)
    await advanceClock(ctx.page, 50)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
  }, advance: 500 },
  { name: 'pointer-leave', run: async ({ page }) => {
    await page.mouse.move(1100, 700)
  }, advance: 500 },
  // 用键盘聚焦：上游没有聚焦样式，看浏览器默认的样子。先按 Shift 才会出现 :focus-visible。
  { name: 'focus-browse', run: async (ctx) => {
    await button(ctx.root, 'Browse components').focus()
    await ctx.key('Shift')
    await expectFocus(ctx, 'Browse components')
    await ctx.page.waitForTimeout(400)
  }, advance: 100 },
  { name: 'focus-docs', run: async (ctx) => {
    await ctx.key('Tab')
    await expectFocus(ctx, 'Read the docs')
    await ctx.page.waitForTimeout(400)
  }, advance: 100 },
  // 抓住一个形状拖起来，指针停住等它被拉到手边。
  { name: 'drag-hold', run: async (ctx) => {
    await ctx.page.mouse.move(1100, 700)
    await grab('Tailwind CSS', [200, 560])(ctx)
  }, advance: 1500, check: 'info' },
  // 继续拖到说明文字上面：形状是实心的，文字压在它上面。
  { name: 'drag-under-description', run: pull([200, 560], [360, 270]), advance: 1500, check: 'info' },
  // 拖到标题上面。
  { name: 'drag-under-heading', run: pull([360, 270], [360, 160]), advance: 1500, check: 'info' },
  // 松手：先是下落中，再落回堆里。
  { name: 'drag-release', run: ({ page }) => release(page), advance: 150, check: 'info' },
  { name: 'drag-settled', advance: 6000, check: 'info' },
  // 甩一个形状：松手速度来自物理里的速度，不是事件时间戳。
  { name: 'throw', run: async (ctx) => {
    await grab('Flow Field', [330, 200], 5)(ctx)
    await release(ctx.page)
  }, advance: 300, check: 'info' },
  { name: 'throw-settled', advance: 8000, check: 'info' },
])
