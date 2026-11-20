import type { StepContext } from '../step.ts'
import { advanceClock, defineSteps } from '../step.ts'

// 轨道宽 max-w-sm（384px），滑块 48px。拖动用 drag（帧间假时钟走固定时间，速度两边一致）。
// 提交、转圈、回绕的 JS 计时器和弹簧受假时钟控制，CSS 过渡（图标淡入淡出、变绿）走真实时间：
// 静止状态前先推进假时钟，再多等一段真实时间。
function settle(ms: number) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await page.waitForTimeout(500)
  }
}

export default defineSteps([
  { name: 'rest' },
  // 点一下：滑块往右探一下再弹回。
  { name: 'tap', run: ({ root, click }) => click(root.getByRole('button')), advance: 100, check: 'info' },
  { name: 'tap-settled', run: settle(800) },
  // 慢慢拖到约 37% 松手：没过 90%、也不算甩，弹回起点（拖得太快会被算成甩动而提交）。
  { name: 'drag-half', run: ({ root, drag }) => drag(root.getByRole('button'), 120, 0, { frames: 10, frameMs: 40, release: false }), check: 'info' },
  { name: 'release-half', run: ({ up }) => up(), advance: 100, check: 'info' },
  { name: 'half-settled', run: settle(1000) },
  // 拖到头松手：提交，转圈（至少 800ms）、变绿、2600ms 后回绕。
  { name: 'drag-commit', run: ({ root, drag }) => drag(root.getByRole('button'), 400, 0, { frames: 12 }), advance: 100, check: 'info' },
  { name: 'confirming', advance: 200, check: 'info' },
  { name: 'done', run: settle(700) },
  { name: 'rewound', run: settle(3500) },
  // 快速甩过半程也算提交。
  { name: 'flick', run: ({ root, drag }) => drag(root.getByRole('button'), 220, 0, { frames: 3, frameMs: 8 }), advance: 300, check: 'info' },
  { name: 'flick-done', run: settle(1500) },
  { name: 'flick-rewound', run: settle(3500) },
  // 键盘：Enter 一步确认。
  { name: 'keyboard', run: async ({ root, page }) => {
    await root.getByRole('button').focus()
    await page.keyboard.press('Enter')
  }, advance: 300, check: 'info' },
  { name: 'keyboard-done', run: settle(1500) },
])
