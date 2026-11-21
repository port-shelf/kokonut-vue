import { defineSteps } from '../step.ts'

// 加载器没有交互，只有四个无限旋转的环（CSS 动画）和一个淡入的文字块。
// 截图时 CSS 动画被直接跳到结束状态，所以只有静止这一帧可比。
export default defineSteps([
  { name: 'rest', advance: 500 },
])
