import { defineStepOptions, defineSteps } from '../step.ts'

// 演示：默认 words 循环（NOW BOARDING → GATE 12 → ON TIME → LAST CALL），每 3800ms 换一个词，
// 每块牌按 40ms 错开，逐片翻过字鼓直到目标字母（一片 56ms）。
// 这是无限循环：同步起点取第一块牌开始翻的那一刻（牌里多出翻页用的两片，共 6 个子元素），对两边都是 t=0。
// 加载初期上游的演示还没水合出来，用 count 不等待。
export const options = defineStepOptions({
  syncStart: {
    ready: async ({ root }) => (await root.locator('span[aria-hidden="true"] > :nth-child(6)').count()) > 0,
  },
})

// 翻页的两片用 Web Animations，假时钟下不会自己走；翻页期间用 info，每次换词的静止帧用 strict。
// 最长的一块牌要翻约 2.5 秒，加上最后一块牌的错开 440ms，3600ms 内全部落定，下一次换词在 3800ms。
export default defineSteps([
  { name: 'flip-start', check: 'info' },
  { name: 'flip-mid', advance: 300, check: 'info' },
  { name: 'gate-settled', advance: 3300 },
  { name: 'on-time-settled', advance: 3800 },
  { name: 'last-call-settled', advance: 3800 },
  { name: 'looped-settled', advance: 3800 },
])
