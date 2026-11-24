import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 演示的最小高度是 560（min-h-[560px]），默认 400 的容器会裁掉下面。
// 粒子的初始位置是 Math.random() * 画布宽高：挂载时量到的尺寸要和上游（懒挂载，盒子已套好）一致，所以 earlyBox。
// 画布一量过尺寸就会被写上 width 属性（水合之前没有），以这一刻作为共同起点。
// alignRandom：上游站点的模块在粒子创建前先取 2 个随机数（探针量过：拦掉统计脚本后上游第一个粒子用的是序列的第 3 个值），我们空取 2 个。
// upstreamCss：a11y-adjustments.json 里记录的演示说明文字颜色调整（亮色 zinc-500 → zinc-600）套到上游上。
export const options = defineStepOptions({
  box: { height: 560 },
  earlyBox: true,
  alignRandom: { oursSkip: 2 },
  upstreamCss: `
    html:not(.dark) .preview-surface p.text-zinc-500 { color: oklch(44.2% 0.017 285.786) !important; }
  `,
  // 起点是组件自己的第一帧：上游的演示 300ms 后才懒挂载，第一帧落在 rAF 网格的另一个位置；我们的页面一水合就挂载，第一帧早得多。
  // 用 canvas[width] 或 50ms 切片做起点，两边相对第一帧会差几毫秒到十几毫秒，点击（阵风的起点按事件时刻记）的截图就对不上。
  // 第一次检查时包一层 requestAnimationFrame，把画布量过尺寸之后请求的第一个回调（组件的第一帧）标出来；ready 在这一帧跑完后为真，
  // 用 1ms 切片推进，这一刻两边都是第一帧之后不到 1ms。
  syncStart: {
    sliceMs: 1,
    ready: async ({ page }) => {
      await page.evaluate(() => {
        const w = window as unknown as { __flowHook?: boolean, __flowFirst?: number | null }
        if (w.__flowHook)
          return
        w.__flowHook = true
        const original = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = (callback) => {
          const mark = w.__flowFirst === undefined && !!document.querySelector('canvas[width]')
          if (mark)
            w.__flowFirst = null
          return original((time) => {
            if (mark)
              w.__flowFirst = time
            callback(time)
          })
        }
      })
      return (await page.evaluate(() => (window as unknown as { __flowFirst?: number | null }).__flowFirst ?? null)) !== null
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

// 时间都从第一帧算起（t），strict 的截图安排在 t ≡ 600（对 1000 取余）：
// 组件每秒做一次清理（destination-out 擦掉 24%）用的是页面的绝对时间，上游的页面比我们晚 300ms 挂载，两边的清理相差约 270ms，
// 清理后要半秒左右才恢复，截图要避开两边的清理之后半秒：上游在 t≈700+1000k，我们在 t≈970+1000k，所以选 t≡600。
export default defineSteps([
  // t = 600
  { name: 'rest', advance: 600 },
  // 指针进入：圆盘在入口处长出来，气流绕开它。t = 1600
  { name: 'hover', run: async ({ page, root }) => {
    const p = await point(root, 0.3, 0.4)
    await page.mouse.move(p.x, p.y)
  }, advance: 1000 },
  // 快速划过：圆盘后面脱落涡旋。t = 1800
  { name: 'move-early', run: sweep([0.3, 0.4], [0.7, 0.6]), advance: 56, check: 'info' },
  // 再过一帧（t = 1816）。划过之后的头几十毫秒两边有 0.03–0.14% 的残差，到 move-settled（t = 2600）回到 0.00%：
  // 脱落涡旋的节拍（now - lastShed < 42ms 按帧时间判）在两边落在相邻的帧上，之后随涡旋衰减消失。这个原因是推断，没有逐帧证实，所以两步都只记录。
  { name: 'move-trail', advance: 16, check: 'info' },
  // t = 2600
  { name: 'move-settled', advance: 784 },
  // 点击：一圈阵风向外扩散。t = 2950
  { name: 'click-gust-early', run: clickAt(0.25, 0.75), advance: 300 },
  // t = 3600
  { name: 'click-gust-settled', advance: 650 },
  // 点在默认内容（标题）上也是阵风：内容层不是按钮。t = 4600
  { name: 'click-on-text', run: async (ctx) => {
    const box = await ctx.root.locator('h2').boundingBox()
    if (!box)
      throw new Error('找不到标题')
    await ctx.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await advanceClock(ctx.page, 50)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
  }, advance: 950 },
  // 指针移出：圆盘缩回，尾迹散去。t = 4700
  { name: 'leave-early', run: async ({ page }) => {
    await page.mouse.move(1100, 700)
  }, advance: 100 },
  // t = 5600
  { name: 'leave-settled', advance: 900 },
])
