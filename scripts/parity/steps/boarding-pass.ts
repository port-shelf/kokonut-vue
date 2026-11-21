import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示每 3.2 秒换一次航班状态。第一次换成“Gate change”的那一刻（状态标签里出现这几个字）作为同步起点。
// 只用 locator.count()，不会等待元素出现。
export const options = defineStepOptions({
  syncStart: {
    ready: ({ root }) => root.locator(':text-is("Gate change")').count().then(count => count > 0),
  },
})

// 推进假时钟，再让进出场动画（Web Animations）和 CSS 过渡走完。
function settle(ms: number) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await finishAnimations(page)
  }
}

export default defineSteps([
  // 起点：刚换成 Gate change，数字在滚动（只记录）。
  { name: 'gate-change-start', check: 'info' },
  { name: 'gate-change-rolling', advance: 150, check: 'info' },
  { name: 'gate-change-settled', run: settle(500) },
  // 3.2 秒后：晚点，两个时间、登机时间一起换。
  { name: 'delayed-rolling', advance: 2800, check: 'info' },
  { name: 'delayed-settled', run: settle(300) },
  // 再过 3.2 秒：登机中。
  { name: 'boarding-settled', run: settle(3200) },
  // 回到第一个状态：和出票时一致，橙色和划线消失。
  { name: 'back-to-on-time', run: settle(3200) },
])
