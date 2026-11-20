import { defineStepOptions, defineSteps } from '../step.ts'

// 演示：默认的 morph 模式，Create → Iterate → Repeat → Ship 循环，每个词停 2200ms，靠 setTimeout 和 rAF 物理驱动。
// 这是无限循环：同步起点（见 step.ts 的 StepOptions）取第一次换词的那一刻（朗读用的 aria-live 文字不再是 "Create"），对两边都是 t=0。
export const options = defineStepOptions({
  syncStart: {
    // 加载初期上游的演示还没水合出来，用 count 不等待。
    ready: async ({ root }) => (await root.locator('[aria-live]:not(:text-is("Create"))').count()) > 0,
  },
})

// 字母在弹簧上飞、落、弹，是逐帧的瞬态，用 info；每个词落定后的静止帧用 strict。
// t=0 换成 Iterate，之后每 2200ms 换一次：Repeat 2200、Ship 4400、Create 6600、Iterate 8800。
export default defineSteps([
  { name: 'switch-start', check: 'info' },
  { name: 'travel-early', advance: 150, check: 'info' },
  { name: 'travel-mid', advance: 300, check: 'info' },
  { name: 'iterate-settled', advance: 1200 },
  { name: 'repeat-start', advance: 650, check: 'info' },
  { name: 'repeat-settled', advance: 1500 },
  { name: 'ship-settled', advance: 2000 },
  { name: 'create-settled', advance: 2000 },
  { name: 'looped-start', advance: 1500, check: 'info' },
  { name: 'looped-settled', advance: 1500 },
])
