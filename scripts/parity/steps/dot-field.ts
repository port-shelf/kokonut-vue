import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 演示的最小高度是 560（min-h-[560px]），默认 400 的容器会裁掉下面。
// 画布一量过尺寸就会被写上 width 属性（水合之前没有），以这一刻作为共同起点：
// 空闲的半色调花纹随 rAF 累计的时间漂移，两边必须从同一帧开始。用 count 不等待。
// upstreamCss：a11y-adjustments.json 里记录的说明文字颜色调整（亮 zinc-500 → zinc-800，暗 zinc-400 → zinc-100）套到上游上。
export const options = defineStepOptions({
  box: { height: 560 },
  upstreamCss: `
    html:not(.dark) .preview-surface p.text-zinc-500 { color: oklch(27.4% 0.006 286.033) !important; }
    html.dark .preview-surface p.dark\\:text-zinc-400 { color: oklch(96.7% 0.001 286.375) !important; }
  `,
  syncStart: {
    ready: async ({ root }) => (await root.locator('canvas[width]').count()) > 0,
  },
})

const canvas = (root: Locator): Locator => root.locator('canvas')

async function point(root: Locator, fx: number, fy: number): Promise<{ x: number, y: number }> {
  const box = await canvas(root).boundingBox()
  if (!box)
    throw new Error('找不到画布')
  return { x: box.x + box.width * fx, y: box.y + box.height * fy }
}

// 指针的速度按 rAF 帧间隔算：每次移动之间假时钟走一帧（16ms），两边的位移和时间差一致。
function swipe(from: [number, number], to: [number, number], frames = 8) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const a = await point(root, from[0], from[1])
    const b = await point(root, to[0], to[1])
    await page.mouse.move(a.x, a.y)
    await advanceClock(page, 16)
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(a.x + ((b.x - a.x) * i) / frames, a.y + ((b.y - a.y) * i) / frames)
      await advanceClock(page, 16)
    }
  }
}

function clickAt(fx: number, fy: number) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const p = await point(root, fx, fy)
    await page.mouse.move(p.x, p.y)
    await advanceClock(page, 50)
    await page.mouse.down()
    await page.mouse.up()
  }
}

export default defineSteps([
  { name: 'rest' },
  // 第一次移动只记下入口位置，不推动点。
  { name: 'hover', run: async ({ page, root }) => {
    const p = await point(root, 0.3, 0.3)
    await page.mouse.move(p.x, p.y)
  }, advance: 200 },
  // 快速划过：点被拖出一条尾迹。
  { name: 'swipe-wake', run: swipe([0.15, 0.25], [0.5, 0.2]), advance: 100, check: 'info' },
  { name: 'swipe-wake-late', advance: 300, check: 'info' },
  { name: 'swipe-settled', advance: 3000 },
  // 点击：冲击环从点击处向外传，中途帧只记录。
  { name: 'shock-early', run: clickAt(0.25, 0.75), advance: 150, check: 'info' },
  { name: 'shock-mid', advance: 350, check: 'info' },
  { name: 'shock-settled', advance: 4000 },
  // 点击默认内容的文字（h2）：不是可交互元素，照样触发冲击。
  { name: 'shock-on-text', run: async (ctx) => {
    const box = await ctx.root.locator('h2').boundingBox()
    if (!box)
      throw new Error('找不到标题')
    await ctx.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await advanceClock(ctx.page, 50)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
  }, advance: 250, check: 'info' },
  { name: 'shock-on-text-settled', advance: 4000 },
  // 指针移出：尾迹停止，回到静止。
  { name: 'leave', run: async ({ page }) => {
    await page.mouse.move(1100, 700)
  }, advance: 1500 },
  { name: 'swipe-after-leave', run: swipe([0.7, 0.8], [0.9, 0.5]), advance: 100, check: 'info' },
  { name: 'swipe-after-leave-settled', advance: 3000 },
])
