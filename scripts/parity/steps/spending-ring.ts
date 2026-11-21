import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 演示比默认的 400px 容器高，加高容器，整个演示都参与比较。
export const options = defineStepOptions({ box: { height: 520 } })

// 圆环的弹簧在 rAF 里跑（受假时钟控制），片段宽度、透明度和读数淡入是 CSS 过渡（真实时间）。
// 每一步先推进假时钟让弹簧落定，再等真实时间让过渡播完。
// 松手速度用事件的 timeStamp（真实时间）：拖动后真实等待超过 80ms 再松手，读数为 0，两边一致。

const ring = (root: Locator): Locator => root.getByRole('slider')

function settle(ms = 3000) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await page.waitForTimeout(500)
  }
}

function legend(name: string) {
  return ({ root, click }: StepContext): Promise<void> => click(root.getByRole('button', { name }))
}

async function focusRing({ root }: StepContext): Promise<void> {
  await ring(root).focus()
}

// 点圆环上某个角度（0° 在顶部，顺时针）的位置，半径取环带中间。
function tapAt(deg: number) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await ring(root).boundingBox()
    if (!box)
      throw new Error('找不到圆环')
    const r = (90 / 240) * box.width
    const rad = (deg * Math.PI) / 180
    await page.mouse.click(box.x + box.width / 2 + r * Math.sin(rad), box.y + box.height / 2 - r * Math.cos(rad))
  }
}

// 点圆心：只是读数，不应该有反应。
async function tapCentre({ page, root }: StepContext): Promise<void> {
  const box = await ring(root).boundingBox()
  if (!box)
    throw new Error('找不到圆环')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}

// 在环带上从 fromDeg 慢慢拖到 toDeg，松手前先停一下，没有甩动。
function slowDrag(fromDeg: number, toDeg: number, frames = 12) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await ring(root).boundingBox()
    if (!box)
      throw new Error('找不到圆环')
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2
    const r = (90 / 240) * box.width
    const at = (deg: number): [number, number] => {
      const rad = (deg * Math.PI) / 180
      return [cx + r * Math.sin(rad), cy - r * Math.cos(rad)]
    }
    await page.mouse.move(...at(fromDeg))
    await page.mouse.down()
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(...at(fromDeg + ((toDeg - fromDeg) * i) / frames))
      await advanceClock(page, 40)
    }
    await page.waitForTimeout(150)
    await page.mouse.up()
  }
}

// 快速拖动后立刻松手，甩出去；松手速度取真实时间戳，只作参考。
function flick(fromDeg: number, toDeg: number) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await ring(root).boundingBox()
    if (!box)
      throw new Error('找不到圆环')
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2
    const r = (90 / 240) * box.width
    const at = (deg: number): [number, number] => {
      const rad = (deg * Math.PI) / 180
      return [cx + r * Math.sin(rad), cy - r * Math.cos(rad)]
    }
    await page.mouse.move(...at(fromDeg))
    await page.mouse.down()
    for (let i = 1; i <= 6; i++) {
      await page.mouse.move(...at(fromDeg + ((toDeg - fromDeg) * i) / 6))
      await advanceClock(page, 16)
    }
    await page.mouse.up()
  }
}

export default defineSteps([
  { name: 'rest', run: settle(0) },
  { name: 'legend-shopping-mid', run: legend('Shopping'), advance: 150, check: 'info' },
  { name: 'legend-shopping', run: settle() },
  { name: 'legend-subscriptions', run: legend('Subscriptions'), advance: 3000 },
  { name: 'legend-subscriptions-settled', run: settle(0) },
  { name: 'key-home', run: async (ctx) => {
    await focusRing(ctx)
    await ctx.key('Home')
  }, advance: 3000 },
  { name: 'key-home-settled', run: settle(0) },
  { name: 'key-left-wraps', run: ({ key }) => key('ArrowLeft'), advance: 3000 },
  { name: 'key-left-wraps-settled', run: settle(0) },
  { name: 'key-right', run: ({ key }) => key('ArrowRight'), advance: 3000 },
  { name: 'key-right-settled', run: settle(0) },
  { name: 'key-end', run: ({ key }) => key('End'), advance: 3000 },
  { name: 'key-end-settled', run: settle(0) },
  { name: 'key-down-wraps', run: ({ key }) => key('ArrowDown'), advance: 3000 },
  { name: 'key-down-wraps-settled', run: settle(0) },
  { name: 'tap-ring', run: tapAt(100), advance: 3000 },
  { name: 'tap-ring-settled', run: settle(0) },
  { name: 'tap-centre', run: tapCentre, advance: 3000 },
  { name: 'tap-centre-settled', run: settle(0) },
  { name: 'drag-slow', run: slowDrag(0, -70), advance: 3000 },
  { name: 'drag-slow-settled', run: settle(0) },
  { name: 'drag-slow-back', run: slowDrag(-90, 120, 20), advance: 3000 },
  { name: 'drag-slow-back-settled', run: settle(0) },
  { name: 'flick-mid', run: flick(-30, 50), advance: 120, check: 'info' },
  { name: 'flick-settled', run: settle(5000) },
])
