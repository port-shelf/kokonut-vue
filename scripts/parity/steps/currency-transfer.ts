import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 演示自己走完四步（每步 1100ms，setTimeout，受假时钟控制）。上游页面加载慢，水合后才开始计时，
// 所以用 syncStart：第二个对勾（第二步完成，金额换成 EUR）出现的那一刻是共同起点。
// 服务端渲染的页面里只有第一个对勾，没水合的上游不会被误判为就绪。只用 locator.count()，不会等待元素出现。
export const options = defineStepOptions({
  syncStart: {
    ready: ({ root }) => root.locator('svg path[stroke-dasharray]').count().then(count => count >= 2),
  },
  // 卡片比默认的 400 高，上下被裁掉。
  box: { height: 480 },
})

// 数字滚动（550ms 加逐位延迟）、轨道、淡入走 CSS，用真实时间；推进假时钟之后要再等一段真实时间。
const SETTLE = 1200

async function play({ page }: StepContext, ms: number): Promise<void> {
  await advanceClock(page, ms)
  await page.waitForTimeout(SETTLE)
}

async function copy({ root, click, page }: StepContext): Promise<void> {
  await click(root.getByRole('button', { name: /Copy reference/ }))
  await page.waitForTimeout(400)
}

export default defineSteps([
  { name: 'converted', run: ctx => play(ctx, 0) },
  { name: 'sent', run: ctx => play(ctx, 1100) },
  { name: 'arrived', run: ctx => play(ctx, 1100) },
  { name: 'hover-copy', run: ({ root, hover, page }) => hover(root.getByRole('button', { name: /Copy reference/ })).then(() => page.waitForTimeout(400)) },
  { name: 'copy-click', run: copy, check: 'info' },
  { name: 'copied-reset', run: ({ page }) => advanceClock(page, 2000).then(() => page.waitForTimeout(400)) },
  { name: 'leave', run: ({ page }) => page.mouse.move(5, 5).then(() => page.waitForTimeout(400)) },
])
