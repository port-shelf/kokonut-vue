import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 演示的最小高度是 560（min-h-[560px]），默认 400 的容器会裁掉下面。
// 等高线的标签避让按挂载时量到的内容框算：量到的尺寸要和上游（懒挂载，盒子已套好）一致，所以 earlyBox。
// 地形随 rAF 累计的时间漂移，点击的波纹按 performance.now() 记起点：起点是组件自己的第一帧。
// 第一次检查时包一层 requestAnimationFrame，把画布量过尺寸之后请求的第一个回调（组件的第一帧）标出来；
// ready 在这一帧跑完后为真，用 1ms 切片推进，两边都是第一帧之后不到 1ms。
// 没有 upstreamCss：默认内容的说明文字已达标（等高线比笔画细，按平均色算），没有改任何颜色。
export const options = defineStepOptions({
  box: { height: 560 },
  earlyBox: true,
  syncStart: {
    sliceMs: 1,
    ready: async ({ page }) => {
      await page.evaluate(() => {
        const w = window as unknown as { __topoHook?: boolean, __topoFirst?: number | null }
        if (w.__topoHook)
          return
        w.__topoHook = true
        const original = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = (callback) => {
          const mark = w.__topoFirst === undefined && !!document.querySelector('canvas[width]')
          if (mark)
            w.__topoFirst = null
          return original((time) => {
            if (mark)
              w.__topoFirst = time
            callback(time)
          })
        }
      })
      return (await page.evaluate(() => (window as unknown as { __topoFirst?: number | null }).__topoFirst ?? null)) !== null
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

// 每次移动之间假时钟走一帧（16ms），共 144ms。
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

// 假时钟走 50ms 再按下，共 50ms。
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
  // 空闲时每 33ms 才重画一次，两边的 rAF 帧格错开不到一帧，截图落在相邻的两次重画之间时差异是 0.17–0.30%，
  // 过了下一次重画（约 +24ms）回到 0.06%：差异只在线的抗锯齿边缘（漂移 6px/s，一帧的相位差约 0.1px）。
  // 逐毫秒探针（+17 到 +36ms）显示结果只在 +23 到 +24ms 之间跳一次，所以 strict 取在重画之后。
  { name: 'rest-between-paints', advance: 600, check: 'info' },
  { name: 'rest', advance: 30 },
  // 指针进入：山丘在入口处升起，等高线向它收拢。
  { name: 'hover', run: async ({ page, root }) => {
    const p = await point(root, 0.3, 0.4)
    await page.mouse.move(p.x, p.y)
  }, advance: 1000 },
  // 快速划过：山丘跟着指针，落后一截。
  { name: 'move-early', run: sweep([0.3, 0.4], [0.7, 0.6]), advance: 56, check: 'info' },
  { name: 'move-settled', advance: 1000 },
  // 点击：一圈波纹向外扩散。
  { name: 'click-ripple-early', run: clickAt(0.25, 0.75), advance: 300, check: 'info' },
  { name: 'click-ripple-mid', advance: 600, check: 'info' },
  // 波纹 1800ms 后散尽。
  { name: 'click-ripple-settled', advance: 1200 },
  // 点在默认内容（标题）上也是波纹：内容层不是按钮。
  { name: 'click-on-text', run: async (ctx) => {
    const box = await ctx.root.locator('p').first().boundingBox()
    if (!box)
      throw new Error('找不到标题')
    await ctx.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await advanceClock(ctx.page, 50)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
  }, advance: 300, check: 'info' },
  { name: 'click-on-text-settled', advance: 1900 },
  // 指针移出：山丘沉下去。
  { name: 'leave-early', run: async ({ page }) => {
    await page.mouse.move(1100, 700)
  }, advance: 100, check: 'info' },
  { name: 'leave-settled', advance: 1000 },
])
