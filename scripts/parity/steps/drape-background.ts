import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 演示的最小高度是 560（min-h-[560px]），默认 400 的容器会裁掉下面。
// 布与格点按挂载时量到的画布宽高铺（createCloth），所以 earlyBox：盒子样式在页面开始解析时就注入。
// 没有 Math.random，不需要 alignRandom。
// 布一直在风里动（wind = 1），模拟用 rAF 的帧间隔累计固定步长，所以起点是组件自己的第一帧：
// 第一次检查时包一层 requestAnimationFrame，把画布量过尺寸（build 写上 width 属性）之后请求的第一个回调标出来，
// ready 在这一帧跑完后为真，用 1ms 切片推进，两边的 rAF 帧格对齐。
// upstreamCss：a11y-adjustments.json 里记录的说明文字颜色调整（亮色 zinc-500 → zinc-600）套到上游上。
export const options = defineStepOptions({
  box: { height: 560 },
  earlyBox: true,
  upstreamCss: `
    html:not(.dark) .preview-surface p.text-zinc-500 { color: oklch(44.2% 0.017 285.786) !important; }
  `,
  syncStart: {
    sliceMs: 1,
    ready: async ({ page }) => {
      await page.evaluate(() => {
        const w = window as unknown as { __drapeHook?: boolean, __drapeFirst?: number | null }
        if (w.__drapeHook)
          return
        w.__drapeHook = true
        const original = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = (callback) => {
          const mark = w.__drapeFirst === undefined && !!document.querySelector('canvas[width]')
          if (mark)
            w.__drapeFirst = null
          return original((time) => {
            if (mark)
              w.__drapeFirst = time
            callback(time)
          })
        }
      })
      return (await page.evaluate(() => (window as unknown as { __drapeFirst?: number | null }).__drapeFirst ?? null)) !== null
    },
  },
})

const canvas = (root: Locator): Locator => root.locator('canvas')

async function point(root: Locator, fx: number, fy: number): Promise<{ x: number, y: number }> {
  const box = await canvas(root).boundingBox()
  if (!box)
    throw new Error('找不到画布')
  return { x: box.x + box.width * fx, y: box.y + box.height * fy }
}

// 每次移动之间假时钟走一帧（16ms）。
function sweep(from: [number, number], to: [number, number], frames = 8) {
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

// 按下抓住最近的一格，慢慢拖到目标点（每步 16ms），在原处停几帧再返回；松手由下一步做。
function grabAndDrag(from: [number, number], to: [number, number], frames = 12) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const a = await point(root, from[0], from[1])
    const b = await point(root, to[0], to[1])
    await page.mouse.move(a.x, a.y)
    await advanceClock(page, 50)
    await page.mouse.down()
    await advanceClock(page, 16)
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(a.x + ((b.x - a.x) * i) / frames, a.y + ((b.y - a.y) * i) / frames)
      await advanceClock(page, 16)
    }
  }
}

async function release({ page }: StepContext): Promise<void> {
  await page.mouse.up()
}

// 时间都从第一帧算起。
export default defineSteps([
  { name: 'rest', advance: 600 },
  // 指针进入：手按住布往后推。
  { name: 'hover', run: async ({ page, root }) => {
    const p = await point(root, 0.3, 0.4)
    await page.mouse.move(p.x, p.y)
  }, advance: 1000 },
  // 划过：手拖着布走。
  { name: 'sweep-early', run: sweep([0.3, 0.4], [0.7, 0.6]), advance: 100, check: 'info' },
  { name: 'sweep-settled', advance: 2000 },
  // 抓住一格拖开：中途帧只记录。
  { name: 'grab-drag-mid', run: grabAndDrag([0.5, 0.7], [0.75, 0.45]), advance: 0, check: 'info' },
  // 按住不放：被抓住的点钉在指针上，布被拉出褶子。
  // 按住时布被拉着，一帧里的物理步数差一步就会让绷紧的褶边（三角形边缘）差几个像素：
  // 实验（每 1ms 截一张，两边同一时刻比）显示只有 +1498…+1513ms 这 16ms 的一帧是 0.029%，其余时刻 0.001%；
  // 同一边两次加载完全一样（0.000%）。是两边 rAF 帧格的亚帧相位，不是渲染噪声，所以 strict 的截图避开这一帧。
  { name: 'grab-held', advance: 1520 },
  // 松手：布落回去，中途帧只记录。
  { name: 'release-early', run: release, advance: 200, check: 'info' },
  { name: 'release-mid', advance: 600, check: 'info' },
  { name: 'release-settled', advance: 4000 },
  // 点在默认内容（标题）上：内容层 pointer-events-none，所以这一下抓住了布。
  { name: 'click-on-text', run: async (ctx) => {
    const box = await ctx.root.locator('h2').boundingBox()
    if (!box)
      throw new Error('找不到标题')
    await ctx.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await advanceClock(ctx.page, 50)
    await ctx.page.mouse.down()
    await advanceClock(ctx.page, 100)
    await ctx.page.mouse.up()
  }, advance: 1500 },
  // 指针移出：手松开，布回到只被风吹的状态。
  { name: 'leave-early', run: async ({ page }) => {
    await page.mouse.move(1100, 700)
  }, advance: 200, check: 'info' },
  { name: 'leave-settled', advance: 3000 },
])
