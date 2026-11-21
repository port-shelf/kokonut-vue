import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示（576px 宽的方格网格，约 576px 高）比默认的 400px 容器高，加高容器让整个网格都参与比较。
export const options = defineStepOptions({ box: { height: 640 } })

// 打开的图片传送到 body，用 viewport 截图。位移、缩放和裁剪都是 motion 的值（rAF，受假时钟控制），
// 松手速度用事件的 timeStamp（真实时间），所以拖动后先真实等待超过 90ms 再松手，让速度读数为 0（两边一致）。
// 快速甩动的结果取决于真实时间，只用 info。

const thumb = (root: Locator, name: string | RegExp): Locator => root.getByRole('button', { name })

// 打开第 n 张缩略图（从 0 开始）。
function openThumb(index: number) {
  return ({ root, click }: StepContext): Promise<void> => click(root.getByRole('button', { name: /^Open / }).nth(index))
}

// 弹簧走完，两边停在同一个状态。
function settle(ms = 1500) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await finishAnimations(page)
  }
}

// 在打开的图片上按下、逐帧拖动后原地停一会儿（让速度读数归零）再松手。
function slowDrag(dx: number, dy: number, frames = 10) {
  return async ({ page }: StepContext): Promise<void> => {
    // 演示容器（固定在左上角 720px 宽，z-index 最高）盖住了视口左上角，点和拖都要落在它外面（x > 720）。
    const x = 800
    const y = 330
    await page.mouse.move(x, y)
    await page.mouse.down()
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(x + (dx * i) / frames, y + (dy * i) / frames)
      await advanceClock(page, 40)
      // 上游用事件的 timeStamp（真实时间）算松手速度：每帧真实等待，速度才稳定且低于甩动阈值。
      await page.waitForTimeout(40)
    }
    await page.waitForTimeout(150)
    await page.mouse.up()
  }
}

const dialogButton = (page: StepContext['page'], name: string): Locator => page.getByRole('dialog').getByRole('button', { name, exact: true })

export default defineSteps([
  { name: 'rest' },
  { name: 'hover', run: ({ root, hover }) => hover(thumb(root, /^Open Misty hills/)) },
  // 打开：缩略图长成大图。
  { name: 'open-mid', run: openThumb(0), advance: 150, capture: 'viewport', check: 'info' },
  { name: 'open', run: settle(), capture: 'viewport' },
  // 方向键翻页；第二张是竖图。
  { name: 'key-next', run: ({ key }) => key('ArrowRight'), advance: 1000, capture: 'viewport' },
  { name: 'key-next-settled', run: settle(0), capture: 'viewport' },
  { name: 'button-next', run: ({ page, click }) => click(dialogButton(page, 'Next photo')), advance: 1000, capture: 'viewport' },
  // 上一张按钮在演示容器盖住的区域里，鼠标点不到，用键盘（聚焦后按 Enter）。
  { name: 'button-prev', run: async ({ page }) => {
    const prev = dialogButton(page, 'Previous photo')
    await prev.focus()
    await page.keyboard.press('Enter')
  }, advance: 1000, capture: 'viewport' },
  { name: 'button-prev-settled', run: settle(0), capture: 'viewport' },
  // 横向拖：不够远，弹回；够远，翻到下一张。
  { name: 'swipe-short', run: slowDrag(-60, 0, 6), advance: 1000, capture: 'viewport' },
  { name: 'swipe-short-settled', run: settle(0), capture: 'viewport' },
  { name: 'swipe-far', run: slowDrag(-300, 0, 10), advance: 1000, capture: 'viewport' },
  { name: 'swipe-far-settled', run: settle(0), capture: 'viewport' },
  // 第一张前面再往右拖：只给一点点。
  { name: 'key-first', run: async ({ page, key }) => {
    // 拖动之后焦点落在 body 上，对话框收不到按键；先把焦点放回关闭按钮。
    await dialogButton(page, 'Close').focus()
    await key('ArrowLeft')
    await page.waitForTimeout(100)
    await key('ArrowLeft')
  }, advance: 1000, capture: 'viewport' },
  { name: 'swipe-blocked', run: slowDrag(200, 0, 8), advance: 800, capture: 'viewport' },
  { name: 'swipe-blocked-settled', run: settle(0), capture: 'viewport' },
  // 竖向拖一小段：弹回；拖到一半停住：缩小、背景变淡。
  { name: 'pull-short', run: slowDrag(10, 50, 6), advance: 1000, capture: 'viewport' },
  { name: 'pull-short-settled', run: settle(0), capture: 'viewport' },
  { name: 'pull-hold', run: async ({ page }) => {
    await page.mouse.move(800, 330)
    await page.mouse.down()
    for (let i = 1; i <= 8; i++) {
      await page.mouse.move(800 + 2 * i, 330 + 10 * i)
      await advanceClock(page, 40)
      await page.waitForTimeout(40)
    }
  }, advance: 400, capture: 'viewport', check: 'info' },
  { name: 'pull-hold-release', run: async ({ page }) => {
    await page.waitForTimeout(150)
    await page.mouse.up()
  }, advance: 1000, capture: 'viewport' },
  { name: 'pull-hold-settled', run: settle(0), capture: 'viewport' },
  // 往下拖够远：飞回原位。
  { name: 'pull-far', run: slowDrag(20, 200, 10), advance: 200, capture: 'viewport', check: 'info' },
  // 大图已经飞回缩略图，查看器关闭，截的是网格。
  { name: 'pull-far-settled', run: settle() },
  // Escape 关闭。
  { name: 'reopen', run: openThumb(3), advance: 1500, capture: 'viewport' },
  { name: 'reopen-settled', run: settle(), capture: 'viewport' },
  { name: 'escape', run: ({ key }) => key('Escape'), advance: 1000 },
  { name: 'escape-settled', run: settle(0) },
  // 关闭按钮。
  { name: 'reopen-2', run: openThumb(1), advance: 1500, capture: 'viewport' },
  { name: 'close-button', run: ({ page, click }) => click(dialogButton(page, 'Close')), advance: 1000 },
  { name: 'close-button-settled', run: settle(0) },
  // 点背景关闭。
  { name: 'reopen-3', run: openThumb(5), advance: 1500, capture: 'viewport' },
  { name: 'backdrop', run: async ({ page }) => {
    await page.mouse.click(1270, 700)
  }, advance: 1000 },
  { name: 'backdrop-settled', run: settle(0) },
  // 键盘打开：Enter。
  { name: 'key-enter', run: async ({ page, root }) => {
    const target = root.getByRole('button', { name: /^Open / }).nth(2)
    await target.waitFor()
    await target.focus()
    await page.keyboard.press('Enter')
  }, advance: 1500, capture: 'viewport' },
  { name: 'key-enter-settled', run: settle(0), capture: 'viewport' },
  { name: 'escape-again', run: ({ key }) => key('Escape'), advance: 1000 },
  { name: 'escape-again-settled', run: settle(0) },
])
