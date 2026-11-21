import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示比默认的 400px 容器高，加高容器，整个演示都参与比较。
export const options = defineStepOptions({ box: { height: 720 } })

// 格子的位移、缩放、抬起是弹簧模拟（rAF，受假时钟控制）；换尺寸时小组件的内容用 motion 淡入淡出（Web Animations）。
// 拖动里的倾斜取决于指针速度，只在落定后用 strict。

const grip = (root: Locator, title: string): Locator => root.getByRole('button', { name: new RegExp(`^Move ${title} \\(`) })
const resize = (root: Locator, title: string): Locator => root.getByRole('button', { name: new RegExp(`^Resize ${title},`) })

// 等弹簧落定、淡入淡出走完，两边停在同一个状态。
function settle(ms = 2500) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await finishAnimations(page)
  }
}

function focusAndPress(title: string, keys: string[], pick: typeof grip = grip) {
  return async ({ page, root }: StepContext): Promise<void> => {
    await pick(root, title).focus()
    for (const key of keys) {
      await page.keyboard.press(key)
      await advanceClock(page, 100)
    }
  }
}

export default defineSteps([
  { name: 'rest' },
  // 悬停一个格子：其他格子变淡，右下角出现缩放手柄。
  { name: 'hover', run: ({ root, hover }) => hover(root.getByText('Notes', { exact: true })), advance: 500 },
  // 键盘：空格拿起 Revenue，右方向键往后挪两格，再空格放下。
  { name: 'key-lift', run: focusAndPress('Revenue', [' ']), advance: 600 },
  { name: 'key-move', run: async ({ page }) => {
    await page.keyboard.press('ArrowRight')
    await advanceClock(page, 100)
    await page.keyboard.press('ArrowRight')
  }, advance: 100, check: 'info' },
  { name: 'key-moved', run: settle(1500), advance: 0 },
  { name: 'key-drop', run: ({ key }) => key(' '), advance: 2500 },
  { name: 'key-dropped', run: settle(0) },
  // 拿起后按 Escape：回到原位。
  { name: 'key-lift-again', run: focusAndPress('Storage', [' ', 'ArrowLeft']), advance: 2500 },
  { name: 'key-cancel', run: ({ key }) => key('Escape'), advance: 2500 },
  { name: 'key-cancelled', run: settle(0) },
  // 键盘缩放：Users 缩窄一列、Revenue 放宽到中号。
  { name: 'resize-key', run: focusAndPress('Active users', ['ArrowLeft', 'ArrowLeft'], resize), advance: 2500 },
  { name: 'resize-key-settled', run: settle(0) },
  { name: 'resize-key-medium', run: focusAndPress('Revenue', ['ArrowRight', 'ArrowRight'], resize), advance: 2500 },
  { name: 'resize-key-medium-settled', run: settle(0) },
  { name: 'resize-key-large', run: focusAndPress('Revenue', ['ArrowRight', 'ArrowRight'], resize), advance: 2500 },
  { name: 'resize-key-large-settled', run: settle(0) },
  // 指针拖动缩放手柄。
  { name: 'resize-drag', run: ({ root, drag }) => drag(resize(root, 'Notes'), 160, 0, { frames: 4, frameMs: 40 }), advance: 2500 },
  { name: 'resize-drag-settled', run: settle(0) },
  // 抓住手柄拖到另一个格子上：顺序改变；拖动途中只记录。
  { name: 'drag-grip-mid', run: ({ root, drag }) => drag(grip(root, 'Uptime'), -300, -250, { frames: 8, frameMs: 40, release: false }), advance: 300, check: 'info' },
  { name: 'drag-grip-hold', advance: 1500, run: ({ page }) => page.waitForTimeout(150) },
  { name: 'drag-grip-drop', run: ({ up }) => up(), advance: 2500 },
  { name: 'drag-grip-dropped', run: settle(0) },
  // 长按格子本体拿起，再拖动。
  { name: 'long-press', run: async ({ page, root }) => {
    const box = await root.getByText('Storage', { exact: true }).boundingBox()
    if (!box)
      throw new Error('找不到 Storage')
    await page.mouse.move(box.x + box.width / 2, box.y + 60)
    await page.mouse.down()
    await advanceClock(page, 500)
  }, advance: 800, check: 'info' },
  { name: 'long-press-drop', run: ({ up }) => up(), advance: 2500 },
  { name: 'long-press-dropped', run: settle(0) },
])
