import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { LIGHT_FOCUS_RING_500 } from '../upstream-css.ts'

// 演示比默认的 400px 容器高，加高容器，整个演示都参与比较。
// upstreamCss 里的聚焦环、图形颜色：a11y-adjustments.json 里记录的非文字对比度调整套到上游上，比较只看有意改动以外的部分。
export const options = defineStepOptions({
  box: { height: 600 },
  upstreamCss: `
    ${LIGHT_FOCUS_RING_500}
  `,
})

// 卡片是弹簧模拟（rAF，受假时钟控制）；详情是 motion 的布局动画和进出场动画。
// 松手速度用事件的 timeStamp（真实时间），所以拖动后先真实等待超过 90ms 再松手，让速度读数为 0（两边一致）。
// 快速甩动的结果取决于真实时间，只用 info。

// 只有最上面那张没有 inert（Playwright 的角色查询不看 inert，所以用属性选择器）。
const top = (root: Locator): Locator => root.locator('section button:not([inert])')

async function center(target: Locator): Promise<{ x: number, y: number }> {
  const box = await target.boundingBox()
  if (!box)
    throw new Error('找不到卡片')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

// 按下、逐帧拖动后在原地停一会儿（让速度读数归零）再松手。
function slowDrag(dx: number, dy: number, frames = 10) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const from = await center(top(root))
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(from.x + (dx * i) / frames, from.y + (dy * i) / frames)
      await advanceClock(page, 40)
    }
    await page.waitForTimeout(150)
    await page.mouse.up()
  }
}

// 等弹簧落定、详情的动画走完，两边停在同一个状态。
function settle(ms = 3000) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await finishAnimations(page)
  }
}

const openTop = ({ root, click }: StepContext): Promise<void> => click(top(root))

// 关闭后马上再打开：上游 motion/react 的进出场收尾比我们晚，1 秒后两边还会停在不同阶段，所以这里等动画走完再截。
async function openAndSettle(ctx: StepContext): Promise<void> {
  await openTop(ctx)
  await settle(1000)(ctx)
}

export default defineSteps([
  { name: 'rest' },
  // 下一张：顶牌向右飞出再回到牌堆底部。
  { name: 'next-mid', run: ({ root, click }) => click(root.getByRole('button', { name: 'Next card' })), advance: 250, check: 'info' },
  { name: 'next', run: settle() },
  { name: 'prev', run: ({ root, click }) => click(root.getByRole('button', { name: 'Previous card' })), advance: 3000 },
  { name: 'prev-settled', run: settle(0) },
  // 键盘：方向键翻牌，焦点跟着新的顶牌。
  { name: 'key-right', run: async ({ page, root }) => {
    await top(root).focus()
    await page.keyboard.press('ArrowRight')
  }, advance: 3000 },
  { name: 'key-right-settled', run: settle(0) },
  { name: 'key-left', run: ({ key }) => key('ArrowLeft'), advance: 3000 },
  { name: 'key-left-settled', run: settle(0) },
  // 拖一小段松手：弹回原位。
  { name: 'drag-short', run: slowDrag(30, -10, 6), advance: 3000 },
  { name: 'short-settled', run: settle(0) },
  // 拖到一半停住：牌堆里下面那张往上抬。
  { name: 'drag-hold', run: async ({ page, root }) => {
    const from = await center(top(root))
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    for (let i = 1; i <= 8; i++) {
      await page.mouse.move(from.x + 8 * i, from.y - 3 * i)
      await advanceClock(page, 40)
    }
  }, advance: 600, check: 'info' },
  { name: 'drag-hold-release', run: async ({ page }) => {
    await page.waitForTimeout(150)
    await page.mouse.up()
  }, advance: 3000 },
  { name: 'hold-settled', run: settle(0) },
  // 拖得够远再松手：被扔出去。
  { name: 'drag-far', run: slowDrag(-130, 20, 10), advance: 3000 },
  { name: 'far-settled', run: settle(0) },
  // 快速甩动：落点取决于真实时间，只记录。
  { name: 'flick', run: ({ root, drag }) => drag(top(root), 120, -20, { frames: 3, frameMs: 8 }), advance: 200, check: 'info' },
  { name: 'flick-settled', run: settle(), check: 'info' },
  // 点顶牌：详情从卡片里展开。
  { name: 'open-mid', run: openTop, advance: 150, check: 'info' },
  { name: 'open', run: settle() },
  { name: 'escape', run: ({ key }) => key('Escape'), advance: 1000 },
  { name: 'escape-settled', run: settle(0) },
  { name: 'reopen', run: openAndSettle },
  { name: 'reopen-settled', run: settle(0) },
  { name: 'close-button', run: ({ root, click }) => click(root.getByRole('button', { name: 'Close details' })), advance: 1000 },
  { name: 'close-settled', run: settle(0) },
  { name: 'reopen-backdrop', run: openAndSettle },
  // 点遮罩（对话框之外）关闭。
  { name: 'backdrop', run: async ({ page }) => {
    await page.mouse.click(520, 200)
  }, advance: 1000 },
  { name: 'backdrop-settled', run: settle(0) },
  // 键盘打开：Enter。
  { name: 'key-enter', run: async ({ page, root }) => {
    await top(root).focus()
    await page.keyboard.press('Enter')
  }, advance: 1000 },
  { name: 'key-enter-settled', run: settle(0) },
  { name: 'escape-again', run: ({ key }) => key('Escape'), advance: 1000 },
  { name: 'escape-again-settled', run: settle(0) },
])
