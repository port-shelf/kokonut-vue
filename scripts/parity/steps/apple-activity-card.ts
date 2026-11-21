import type { Locator, Page } from 'playwright'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 圆环在进入视口后才开始画：进入视口时第一帧把图例里的数字写成 0（之前是最终值），以此作为同步起点。
// 只用 locator.count()，不会等待元素出现。
export const options = defineStepOptions({
  syncStart: {
    ready: ({ root }) => root.locator('li span[aria-hidden="true"] > span:text-is("0")').count().then(count => count > 0),
  },
})

const ring = (root: Locator, label: string): Locator => root.getByRole('img', { name: new RegExp(`^${label}:`) })

// 指针移到某个圆环的轨道上（轨道是圆环自己的悬停目标）：圆心右侧、半径 (size - 16) / 2 处。
function hoverRing(label: string, size: number) {
  return async ({ page, root }: { page: Page, root: Locator }): Promise<void> => {
    const box = await ring(root, label).boundingBox()
    if (!box)
      throw new Error('找不到圆环')
    await page.mouse.move(box.x + box.width / 2 + (size - 16) / 2, box.y + box.height / 2)
  }
}

async function hoverLegend({ page, root }: { page: Page, root: Locator }, label: string): Promise<void> {
  const box = await root.locator('li', { hasText: label }).boundingBox()
  if (!box)
    throw new Error('找不到图例')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
}

export default defineSteps([
  // 开始：数字从 0 起，圆环依次画出（动画中途只记录）。
  { name: 'start', check: 'info' },
  { name: 'draw-500', advance: 500, check: 'info' },
  // 超过目标的 EXERCISE 圆环：第二圈和带阴影的圆头、到达目标时的脉冲。
  { name: 'draw-1000', advance: 500, check: 'info' },
  { name: 'draw-1500', advance: 500, check: 'info' },
  // 画完：数字落在真实值上。
  { name: 'drawn', advance: 2500 },
  // 悬停某个圆环：其余圆环和图例变暗。
  { name: 'hover-move', run: hoverRing('MOVE', 200), advance: 300 },
  { name: 'hover-exercise', run: hoverRing('EXERCISE', 160), advance: 300 },
  { name: 'hover-stand', run: hoverRing('STAND', 120), advance: 300 },
  // 悬停图例里的一行：圆环同样聚焦。
  { name: 'hover-legend', run: ctx => hoverLegend(ctx, 'EXERCISE'), advance: 300 },
  // 移开。
  { name: 'leave', run: ({ page }) => page.mouse.move(5, 5), advance: 300 },
  // 键盘：圆环可以聚焦，聚焦时同样聚焦这个圆环。
  { name: 'focus-ring', run: ({ root }) => ring(root, 'EXERCISE').focus(), advance: 300 },
  { name: 'blur-ring', run: ({ root }) => ring(root, 'EXERCISE').blur(), advance: 300 },
  { name: 'idle', run: ({ page }) => advanceClock(page, 500) },
])
