import { defineStepOptions, defineSteps } from '../step.ts'

// 演示：deleteMode="select"、typos=0.06，种子固定，打字和删除全部由 setTimeout 驱动。
// 这是无限循环：两边开始的假时间取决于各自的真实加载耗时，所以用同步起点（见 step.ts 的 StepOptions）：
// 假时钟在导航前暂停，推进到第一次按键（光标 data-idle 变成 false）的那一刻，对两边都是 t=0。
export const options = defineStepOptions({
  syncStart: {
    ready: async ({ root }) => (await root.locator('[data-idle="false"]').count()) > 0,
  },
})

// 光标闪烁是 CSS 动画，截图时被 Playwright 跳到结束状态，不影响比较。
// 打字中途、选中扫过、删除中途是逐帧的瞬态，用 info；整句打完停住的帧用 strict。
export default defineSteps([
  { name: 'first-key' },
  { name: 'typing-early', advance: 150 },
  { name: 'typing-mid', advance: 250 },
  { name: 'typed-first', advance: 900 },
  { name: 'select-sweep', advance: 700 },
  { name: 'cut-and-next', advance: 600 },
  { name: 'typed-second', advance: 2500 },
  { name: 'later', advance: 4000 },
  { name: 'looped', advance: 6000 },
])
