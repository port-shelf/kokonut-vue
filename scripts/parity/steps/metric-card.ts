import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'
import { LIGHT_FOCUS_RING_500 } from '../upstream-css.ts'

// 卡片比默认的 400px 容器高，加高容器。
// upstreamCss 里的聚焦环、图形颜色：a11y-adjustments.json 里记录的非文字对比度调整套到上游上，比较只看有意改动以外的部分。
export const options = defineStepOptions({
  box: { height: 500 },
  upstreamCss: `
    ${LIGHT_FOCUS_RING_500}
  `,
})

// 折线变形在 rAF 里跑（假时钟），数字滚动、药丸滑动、占比条是 CSS 过渡（真实时间）。
// 每一步先推进假时钟让变形走完，再等真实时间让过渡播完，之后才是确定状态。

const chart = (root: Locator): Locator => root.getByRole('slider')

function settle(ms = 800) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await page.waitForTimeout(700)
  }
}

// 指针移到图表横向 fraction 处（0 到 1），纵向取中间。
function moveTo(fraction: number) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await chart(root).boundingBox()
    if (!box)
      throw new Error('找不到图表')
    await page.mouse.move(box.x + box.width * fraction, box.y + box.height / 2)
  }
}

// 从 from 拖到 to，分几帧移动。
function dragRange(from: number, to: number) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await chart(root).boundingBox()
    if (!box)
      throw new Error('找不到图表')
    const y = box.y + box.height / 2
    await page.mouse.move(box.x + box.width * from, y)
    await page.mouse.down()
    const frames = 6
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(box.x + box.width * (from + ((to - from) * i) / frames), y)
      await advanceClock(page, 50)
    }
    await page.mouse.up()
  }
}

export default defineSteps([
  { name: 'rest', run: settle(0) },
  { name: 'hover-day', run: moveTo(0.4), advance: 100 },
  { name: 'hover-event', run: moveTo(0.1), advance: 100 },
  { name: 'leave', run: async ({ page }) => {
    await page.mouse.move(5, 5)
  }, advance: 100 },
  { name: 'period-7', run: ({ root }) => root.getByRole('button', { name: '7D' }).click(), advance: 100, check: 'info' },
  { name: 'period-7-settled', run: settle() },
  { name: 'period-90', run: ({ root }) => root.getByRole('button', { name: '90D' }).click(), advance: 100, check: 'info' },
  { name: 'period-90-settled', run: settle() },
  { name: 'segment-usage', run: ({ root }) => root.getByRole('button', { name: 'Show only Usage' }).click(), advance: 100, check: 'info' },
  { name: 'segment-usage-settled', run: settle() },
  { name: 'drag-range', run: dragRange(0.3, 0.7), advance: 100 },
  { name: 'range-settled', run: settle(0) },
  { name: 'clear', run: ({ root }) => root.getByRole('button', { name: 'Clear' }).click(), advance: 100 },
  { name: 'segment-all', run: ({ root }) => root.getByRole('button', { name: 'Show all of Revenue' }).click(), advance: 100 },
  { name: 'all-settled', run: settle() },
  { name: 'key-left', run: async ({ root, key }) => {
    await chart(root).focus()
    await key('ArrowLeft')
  }, advance: 100 },
  { name: 'key-shift-left', run: async ({ key }) => {
    await key('Shift+ArrowLeft')
    await key('Shift+ArrowLeft')
  }, advance: 100 },
  { name: 'key-home', run: ({ key }) => key('Home'), advance: 100 },
  { name: 'key-escape', run: ({ key }) => key('Escape'), advance: 100 },
])
