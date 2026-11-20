import { defineStepOptions, defineSteps } from '../step.ts'

// 演示：标题 trigger="idle"（首次 1200ms 后，之后每 4-9 秒随机间隔爆发一次），
// 状态词 trigger="change"：每 2400ms 换一个词（Connecting → Online → Syncing → Degraded → Offline），换词本身就是一次爆发。
// 这是无限循环：同步起点（见 step.ts 的 StepOptions）取第一次换词开始的那一刻（出现旧文字层 data-text="from"），对两边都是 t=0。
// Math.random 是固定种子的，两边消耗随机数的顺序一致，爆发的形状相同。
export const options = defineStepOptions({
  syncStart: {
    // 加载初期上游的演示还没水合出来，用 count 不等待。
    ready: async ({ root }) => (await root.locator('[data-text="from"]').count()) > 0,
  },
})

// 爆发是 Web Animations 的逐帧硬切，假时钟下不会自己走，只有换词的 JS 计时器走假时钟；爆发中途用 info，每次爆发结束后的静止帧用 strict。
export default defineSteps([
  { name: 'change-start', check: 'info' },
  { name: 'change-mid', advance: 150, check: 'info' },
  { name: 'online-settled', advance: 800 },
  { name: 'idle-burst', advance: 700, check: 'info' },
  { name: 'syncing-settled', advance: 2000 },
  { name: 'degraded-settled', advance: 2400 },
  { name: 'offline-settled', advance: 2400 },
  { name: 'looped-settled', advance: 2400 },
])
