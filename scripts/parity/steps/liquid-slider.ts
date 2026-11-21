import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineSteps } from '../step.ts'

// 水位弹簧、水面波动、气泡都在 rAF 里跑（受假时钟控制）。气泡的生成用的是确定性的种子，但步骤里按下和拖动的真实时间戳会影响
// 指针的横向速度，所以动画中途只用 info；水面回到水平（静止）之后再用 strict 比较。

const slider = (root: Locator): Locator => root.getByRole('slider')

function settle(ms = 4000) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await page.waitForTimeout(400)
  }
}

// 在杯子里按下并拖到纵向比例 fraction（0 在容器顶部），沿途每帧推进假时钟；hold 为真时不松手。
function dragTo(fraction: number, options: { frames?: number, hold?: boolean } = {}) {
  const { frames = 6, hold = false } = options
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await slider(root).boundingBox()
    if (!box)
      throw new Error('找不到滑块')
    const x = box.x + box.width / 2
    await page.mouse.move(x, box.y + box.height * 0.5)
    await page.mouse.down()
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(x, box.y + box.height * (0.5 + ((fraction - 0.5) * i) / frames))
      await advanceClock(page, 40)
    }
    // 在同一位置多发几次 pointermove，让两边的横向速度都衰减到 0。
    for (let i = 0; i < 4; i++) {
      await page.mouse.move(x, box.y + box.height * fraction)
      await advanceClock(page, 40)
    }
    if (!hold)
      await page.mouse.up()
  }
}

export default defineSteps([
  { name: 'rest' },
  { name: 'key-up', run: async ({ root, key }) => {
    await slider(root).focus()
    await key('ArrowUp')
  }, advance: 150, check: 'info' },
  { name: 'key-up-settled', run: settle() },
  { name: 'key-down', run: ({ key }) => key('ArrowDown'), advance: 4000 },
  { name: 'key-down-settled', run: settle(0) },
  { name: 'page-up', run: ({ key }) => key('PageUp'), advance: 4000 },
  { name: 'page-up-settled', run: settle(0) },
  { name: 'key-end', run: ({ key }) => key('End'), advance: 4000 },
  { name: 'key-end-settled', run: settle(0) },
  { name: 'key-home', run: ({ key }) => key('Home'), advance: 4000 },
  { name: 'key-home-settled', run: settle(0) },
  { name: 'drag-held', run: dragTo(0.45, { hold: true }), advance: 100, check: 'info' },
  { name: 'drag-released', run: async (ctx) => {
    await ctx.up()
    await settle()(ctx)
  } },
])
