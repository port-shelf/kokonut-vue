import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 演示的最小高度是 560（min-h-[560px]），默认 400 的容器会裁掉下面。
// 画布按挂载时量到的根元素宽高铺、说明文字的位置也按它算（build），所以 earlyBox：盒子样式在页面开始解析时就注入。
// alignRandom：上游站点的模块在组件第一次取随机数之前先取 2 个（探针量过：上游共 47 个，前 2 个来自站点模块，
// 后 45 个是 bloom 的 9 滴 × 5 个；我们 45 个，全来自组件），所以我们空取 2 个。
// 起点是组件自己的第一帧：active、born、touched 都用 performance.now()，起点不同两边的“聚拢”和“入睡”时刻就不同。
// 第一次检查时包一层 requestAnimationFrame，把画布量过尺寸（build 写上 width 属性）之后请求的第一个回调标出来，
// ready 在这一帧跑完后为真，用 1ms 切片推进，两边的 rAF 帧格对齐。
// 残留差异（rest 约 0.2%）：born 在挂载时取，上游懒挂载在 300ms、第一帧在 304ms（born 比第一帧早 4ms），
// 我们水合时挂载在 1ms、第一帧在 16ms（早 15ms），入场 1.5 秒里 age 差 11ms，gather 曲线差一点点。
// 实验：临时把我们的 born 和 active 加 11ms，rest 回到 0.00%（已还原，组件保持上游的计时）。
export const options = defineStepOptions({
  box: { height: 560 },
  earlyBox: true,
  alignRandom: { oursSkip: 2 },
  syncStart: {
    sliceMs: 1,
    ready: async ({ page }) => {
      await page.evaluate(() => {
        const w = window as unknown as { __inkHook?: boolean, __inkFirst?: number | null }
        if (w.__inkHook)
          return
        w.__inkHook = true
        const original = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = (callback) => {
          const mark = w.__inkFirst === undefined && !!document.querySelector('canvas[width]')
          if (mark)
            w.__inkFirst = null
          return original((time) => {
            if (mark)
              w.__inkFirst = time
            callback(time)
          })
        }
      })
      return (await page.evaluate(() => (window as unknown as { __inkFirst?: number | null }).__inkFirst ?? null)) !== null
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
function sweep(from: [number, number], to: [number, number], frames = 8, down = false) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const a = await point(root, from[0], from[1])
    const b = await point(root, to[0], to[1])
    await page.mouse.move(a.x, a.y)
    await advanceClock(page, 16)
    if (down) {
      await page.mouse.down()
      await advanceClock(page, 16)
    }
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(a.x + ((b.x - a.x) * i) / frames, a.y + ((b.y - a.y) * i) / frames)
      await advanceClock(page, 16)
    }
    if (down)
      await page.mouse.up()
  }
}

// 时间都从第一帧算起。
export default defineSteps([
  // 入场的墨滴还在汇聚（前 1.5 秒是 bloom）：中途帧只记录。
  { name: 'drop-in', advance: 700, check: 'info' },
  // 5 秒后循环入睡，画面定住。
  { name: 'rest', advance: 6000 },
  // 指针进入并划过：只搅水不落墨。流体是混沌的，中途帧只记录（前 6 次移动两边完全一致，之后细丝处开始出现细小差别）。
  { name: 'hover', run: sweep([0.2, 0.4], [0.8, 0.4]), advance: 100, check: 'info' },
  // 停手 1.2 秒后字聚拢，5 秒后入睡：定住的画面。
  // 搅动过的流体是混沌的：两边的指针输入完全相同，但第 7 次移动起细丝处就出现细小差别并逐帧放大（实验：born 对齐后依然如此），
  // 所以搅动之后墨还在画面里的步骤都只记录，墨褪尽后的 faded 步骤才是 strict。
  { name: 'hover-settled', advance: 8000, check: 'info' },
  // 按住划过字：搅水并落下一道墨。
  { name: 'stroke-early', run: sweep([0.2, 0.55], [0.8, 0.3], 10, true), advance: 100, check: 'info' },
  { name: 'stroke-mid', advance: 1500, check: 'info' },
  { name: 'stroke-settled', advance: 8000, check: 'info' },
  // 点在默认内容（说明文字）上：内容层 pointer-events-none，所以这一下落了一滴墨。
  { name: 'click-on-text', run: async (ctx) => {
    const box = await ctx.root.locator('p').boundingBox()
    if (!box)
      throw new Error('找不到说明文字')
    await ctx.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await advanceClock(ctx.page, 50)
    await ctx.page.mouse.down()
    await advanceClock(ctx.page, 100)
    await ctx.page.mouse.up()
  }, advance: 200, check: 'info' },
  { name: 'click-on-text-settled', advance: 8000, check: 'info' },
  // 指针移出：只是把手收起，画面不变。
  { name: 'leave', run: async ({ page }) => {
    await page.mouse.move(1100, 700)
  }, advance: 1000, check: 'info' },
  // 最后一次搅动之后 10 秒：墨褪尽、循环入睡。画面和 leave 完全一样（睡着后不再演化），差异 0.5% 落在字的边缘：
  // gather 每帧只把红通道向字形拉近 6%，搅出来的细丝残留被睡眠定格，两边的残留形状不同（见侧图），所以这一步也只记录，
  // 没法取到近 0 的 strict；近 0 的 strict 只有搅动之前的 rest。
  { name: 'faded', advance: 10_000, check: 'info' },
])
