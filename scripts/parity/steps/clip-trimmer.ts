import type { Locator, Page } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'
import { LIGHT_FOCUS_RING_500, ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示（卡片 + 手柄上方的提示）比默认的 400px 容器高；480 能装下整张卡片和手柄上方的数值提示。
// upstreamCss：把 a11y-adjustments.json 里记录的 4 处对比度调整套到上游上，比较只看这些有意改动以外的部分。
export const options = defineStepOptions({
  box: { height: 480 },
  upstreamCss: `
    ${LIGHT_FOCUS_RING_500}
    html:not(.dark) .preview-surface .text-zinc-400.tabular-nums { color: ${ZINC_500} !important; }
    html.dark .preview-surface .dark\\:text-zinc-500.tabular-nums { color: ${ZINC_400} !important; }
    html:not(.dark) .preview-surface .bg-zinc-300.w-px { background-color: ${ZINC_500} !important; }
    html.dark .preview-surface .dark\\:bg-zinc-700.w-px { background-color: ${ZINC_500} !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态累积。条带宽 448px、12 秒，每秒约 37.33px，吸附距离 5px（约 0.134 秒）。
// 手柄、提示、网格线的颜色过渡走真实时间，每个操作之后真实等一会儿再截图。
// 远程图片（Unsplash）两边都要加载完：第一步先等所有 img 完成。

const handle = (root: Locator, name: 'Trim start' | 'Trim end'): Locator => root.getByRole('slider', { name, exact: true })
const strip = (root: Locator): Locator => root.locator('.touch-none')
const rangeArea = (root: Locator): Locator => root.locator('[data-part="range"]')
const playButton = (root: Locator): Locator => root.getByRole('button', { name: /^(Play|Pause)$/ })
const resetButton = (root: Locator): Locator => root.getByRole('button', { name: 'Reset', exact: true })

async function pause(page: Page, ms = 400): Promise<void> {
  await page.waitForTimeout(ms)
}

async function imagesLoaded({ page, root }: StepContext): Promise<void> {
  await root.locator('img').first().waitFor()
  await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll('.preview-surface img, .stage img')] as HTMLImageElement[]
    return imgs.length > 0 && imgs.every(img => img.complete && img.naturalWidth > 0)
  }, undefined, { timeout: 30_000 })
  await pause(page)
}

// 鼠标移到演示里的空白处（容器左上角内侧）。
async function park({ page, root }: StepContext): Promise<void> {
  const box = await root.boundingBox()
  if (!box)
    throw new Error('找不到演示容器')
  await page.mouse.move(box.x + 8, box.y + 8)
}

// 从手柄中心按下，向右拖 dx 像素，hold 为真时不松手。
function dragHandle(name: 'Trim start' | 'Trim end', dx: number, hold = false) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.drag(handle(ctx.root, name), dx, 0, { frames: 8, frameMs: 16, release: !hold })
    await pause(ctx.page)
  }
}

async function release(ctx: StepContext): Promise<void> {
  await ctx.up()
  await park(ctx)
  await pause(ctx.page)
}

// 断言焦点落在哪个滑块或按钮上，两边都要一致。
async function expectFocus(page: Page, label: string): Promise<void> {
  const label_ = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim() ?? document.activeElement?.tagName)
  if (label_ !== label)
    throw new Error(`焦点应在 “${label}”，实际在 “${label_}”`)
}

function focusHandle(name: 'Trim start' | 'Trim end') {
  return async (ctx: StepContext): Promise<void> => {
    await park(ctx)
    const target = handle(ctx.root, name)
    await target.waitFor()
    await target.focus()
    await expectFocus(ctx.page, name)
    await pause(ctx.page, 300)
  }
}

function press(name: 'Trim start' | 'Trim end', keyName: string) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.key(keyName)
    await expectFocus(ctx.page, name)
    await pause(ctx.page, 300)
  }
}

// 在条带上从 fromSec 秒按下、拖到 toSec 秒（seek 拖动），hold 为真时不松手。
function seekDrag(fromSec: number, toSec: number) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await strip(root).boundingBox()
    if (!box)
      throw new Error('找不到条带')
    const at = (s: number): number => box.x + (s / 12) * box.width
    const y = box.y + box.height / 2
    await page.mouse.move(at(fromSec), y)
    await page.mouse.down()
    for (let i = 1; i <= 8; i++) {
      await page.mouse.move(at(fromSec + ((toSec - fromSec) * i) / 8), y)
      await advanceClock(page, 16)
    }
    await page.mouse.up()
    await park({ page, root } as StepContext)
    await pause(page)
  }
}

export default defineSteps([
  { name: 'rest', run: imagesLoaded },
  { name: 'hover-play', run: ({ root, hover }) => hover(playButton(root)) },
  // 拖开始手柄：按住时显示切点提示、播放头淡出、握把变白。
  { name: 'start-drag-held', run: dragHandle('Trim start', 75, true) },
  { name: 'start-drag-released', run: release },
  // 吸附：目标 3.05 秒距整秒不到 2px，拖到 3.0，刻度尺上的 3 变橙。
  { name: 'start-snap-held', run: dragHandle('Trim start', -50.4, true) },
  { name: 'start-snap-released', run: release },
  { name: 'end-snap-held', run: dragHandle('Trim end', -110.5, true) },
  { name: 'end-snap-released', run: release },
  // 夹住：结束手柄不能越过开始手柄（最短 1 秒）。
  { name: 'end-clamped-at-start', run: dragHandle('Trim end', -400) },
  { name: 'start-clamped-at-zero', run: dragHandle('Trim start', -400) },
  { name: 'start-clamped-at-end', run: dragHandle('Trim start', 400) },
  { name: 'end-clamped-at-duration', run: dragHandle('Trim end', 500) },
  // 拖整个范围：长度不变，夹在 0 到 12 之间。
  { name: 'range-drag', run: async (ctx) => {
    await ctx.drag(rangeArea(ctx.root), -100, 0, { frames: 8, frameMs: 16 })
    await park(ctx)
    await pause(ctx.page)
  } },
  // 在范围内点一下：播放头跳到那里。
  { name: 'range-tap', run: async (ctx) => {
    await ctx.click(rangeArea(ctx.root))
    await park(ctx)
    await pause(ctx.page)
  } },
  // 在条带上按下并拖动：从范围外按下，拖进范围里，播放头跟着走并夹在范围内。
  { name: 'seek-drag', run: seekDrag(11, 5) },
  { name: 'hover-reset', run: ({ root, hover }) => hover(resetButton(root)) },
  { name: 'reset-click', run: async (ctx) => {
    await ctx.click(resetButton(ctx.root))
    await park(ctx)
    await pause(ctx.page)
  } },
  // 键盘：开始手柄（箭头 0.1 秒、Shift 加箭头 1 秒、Home、End）。
  { name: 'start-focus', run: focusHandle('Trim start') },
  { name: 'start-key-right', run: press('Trim start', 'ArrowRight') },
  { name: 'start-key-up', run: press('Trim start', 'ArrowUp') },
  { name: 'start-key-shift-right', run: press('Trim start', 'Shift+ArrowRight') },
  { name: 'start-key-left', run: press('Trim start', 'ArrowLeft') },
  { name: 'start-key-down', run: press('Trim start', 'ArrowDown') },
  { name: 'start-key-shift-left', run: press('Trim start', 'Shift+ArrowLeft') },
  { name: 'start-key-end', run: press('Trim start', 'End') },
  { name: 'start-key-home', run: press('Trim start', 'Home') },
  // 结束手柄。
  { name: 'end-focus', run: focusHandle('Trim end') },
  { name: 'end-key-left', run: press('Trim end', 'ArrowLeft') },
  { name: 'end-key-down', run: press('Trim end', 'ArrowDown') },
  { name: 'end-key-up', run: press('Trim end', 'ArrowUp') },
  { name: 'end-key-shift-left', run: press('Trim end', 'Shift+ArrowLeft') },
  { name: 'end-key-shift-right', run: press('Trim end', 'Shift+ArrowRight') },
  { name: 'end-key-home', run: press('Trim end', 'Home') },
  // 播放：范围 0 到 1 秒，假时钟走固定时间；再暂停。
  { name: 'play', run: async (ctx) => {
    await ctx.click(playButton(ctx.root))
    await advanceClock(ctx.page, 400)
    await park(ctx)
    await pause(ctx.page)
  } },
  { name: 'pause', run: async (ctx) => {
    await ctx.click(playButton(ctx.root))
    await park(ctx)
    await pause(ctx.page)
  } },
  { name: 'end-key-end', run: async (ctx) => {
    await focusHandle('Trim end')(ctx)
    await press('Trim end', 'End')(ctx)
  } },
  { name: 'reset-final', run: async (ctx) => {
    await ctx.click(resetButton(ctx.root))
    await park(ctx)
    await pause(ctx.page)
  } },
])
