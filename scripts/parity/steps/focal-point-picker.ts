import type { Locator, Page } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'
import { ZINC_500 } from '../upstream-css.ts'

// 演示（照片 + 三个裁剪预览 + 页脚）比默认的 400px 容器高，用能装下整张卡片的最小高度（卡片约 631px 高，上下各留 32px 内边距里的余量）。
// upstreamCss：把 a11y-adjustments.json 里记录的 3 处对比度调整套到上游上，比较只看这些有意改动以外的部分：
// 1. 亮色下裁剪预览按钮聚焦环 zinc-400 → zinc-500（只在聚焦时改，不动悬停选中的 zinc-900 环）；
// 2. 准星四条臂线加 1px 黑 50% 描边；
// 3. 准星圆点的白环外加 2px 可见的黑 50% 外环（盖在 --tw-shadow 上，ring-1 的白环保留）。
export const options = defineStepOptions({
  box: { height: 640 },
  upstreamCss: `
    html:not(.dark) .preview-surface .group:focus-visible .group-focus-visible\\:ring-zinc-400 { --tw-ring-color: ${ZINC_500} !important; }
    .preview-surface button[aria-label^="Focal point"] span.bg-white { box-shadow: 0 0 0 1px rgb(0 0 0 / 0.5) !important; }
    .preview-surface button[aria-label^="Focal point"] span.bg-orange-600 { --tw-shadow: 0 0 0 3px rgb(0 0 0 / 0.5) !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态累积。
// 过渡（裁剪框 200ms、点的滑动 280ms、预览图的 object-position、预览框的 ring）走真实时间，每个操作之后真实等一会儿再截图。
// 远程图片（Unsplash）两边都要加载完：第一步先等所有 img 完成。

const frame = (root: Locator): Locator => root.locator('.touch-none')
const pointButton = (root: Locator): Locator => root.getByRole('button', { name: /^Focal point/ })
const cropButton = (root: Locator, label: 'Avatar' | 'Banner' | 'Story'): Locator => root.getByRole('button', { name: label, exact: true })

async function pause(page: Page, ms = 500): Promise<void> {
  await page.waitForTimeout(ms)
}

async function imagesLoaded({ page, root }: StepContext): Promise<void> {
  await root.locator('img').first().waitFor()
  await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll('.preview-surface img, .stage img')] as HTMLImageElement[]
    return imgs.length > 0 && imgs.every(img => img.complete && img.naturalWidth > 0)
  }, undefined, { timeout: 30_000 })
  await pause(page, 400)
}

// 鼠标移到演示里的空白处（容器左上角内侧，卡片外）。
async function park({ page, root }: StepContext): Promise<void> {
  const box = await root.boundingBox()
  if (!box)
    throw new Error('找不到演示容器')
  await page.mouse.move(box.x + 4, box.y + 4)
}

// 断言焦点落在哪个按钮上，两边都要一致。
async function expectFocus(page: Page, label: string): Promise<void> {
  const actual = await page.evaluate(() => {
    const el = document.activeElement
    return el?.getAttribute('aria-label')?.replace(/^(Focal point).*$/, '$1') ?? el?.textContent?.trim() ?? el?.tagName
  })
  if (actual !== label)
    throw new Error(`焦点应在 “${label}”，实际在 “${actual}”`)
}

function hoverCrop(label: 'Avatar' | 'Banner' | 'Story') {
  return async ({ page, root, hover }: StepContext): Promise<void> => {
    await hover(cropButton(root, label))
    await pause(page)
  }
}

// 从点的中心按下，拖 (dx, dy)，hold 为真时不松手。
function dragPoint(dx: number, dy: number, hold = false) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.drag(pointButton(ctx.root), dx, dy, { frames: 8, frameMs: 16, release: !hold })
    await pause(ctx.page, 300)
  }
}

async function release(ctx: StepContext): Promise<void> {
  await ctx.up()
  await park(ctx)
  await pause(ctx.page, 300)
}

// 在照片上按 (fx, fy) 的位置点一下：点滑过去，等 280ms 的滑动结束。
function clickPhoto(fx: number, fy: number) {
  return async (ctx: StepContext): Promise<void> => {
    const box = await frame(ctx.root).boundingBox()
    if (!box)
      throw new Error('找不到照片')
    await ctx.page.mouse.move(box.x + box.width * fx, box.y + box.height * fy)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
    await park(ctx)
    await pause(ctx.page, 700)
  }
}

function focusPoint() {
  return async (ctx: StepContext): Promise<void> => {
    await park(ctx)
    const target = pointButton(ctx.root)
    await target.waitFor()
    await target.focus()
    await expectFocus(ctx.page, 'Focal point')
    await pause(ctx.page, 300)
  }
}

function press(label: string, keyName: string) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.key(keyName)
    await expectFocus(ctx.page, label)
    await pause(ctx.page, 600)
  }
}

export default defineSteps([
  { name: 'rest', run: imagesLoaded },
  // 悬停每个裁剪：照片上画出它的窗口，其余变暗；预览框出现 ring。
  { name: 'hover-avatar', run: hoverCrop('Avatar') },
  { name: 'hover-banner', run: hoverCrop('Banner') },
  { name: 'hover-story', run: hoverCrop('Story') },
  { name: 'rest-again', run: async (ctx) => {
    await park(ctx)
    await pause(ctx.page)
  } },
  // 拖点：按住时跟手；松开后停在新位置，预览跟着变。
  { name: 'drag-held', run: dragPoint(-120, 70, true) },
  { name: 'drag-released', run: release },
  // 夹在照片边缘：拖出去很远，点停在角上。
  { name: 'drag-clamp-top-left', run: dragPoint(-1000, -1000) },
  // 点这时停在照片的左上角（圆角之外，点中心点不到按钮）：从照片中央按下，拖到照片外的右下方。
  { name: 'drag-clamp-bottom-right', run: async (ctx) => {
    await park(ctx)
    const box = await frame(ctx.root).boundingBox()
    if (!box)
      throw new Error('找不到照片')
    const { page } = ctx
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    for (let i = 1; i <= 8; i++) {
      await page.mouse.move(box.x + box.width / 2 + (i * 600) / 8, box.y + box.height / 2 + (i * 600) / 8)
      await advanceClock(page, 16)
    }
    await page.mouse.up()
    await park(ctx)
    await pause(page, 300)
  } },
  // 点照片：点滑到点击处，预览图跟着滑。
  { name: 'click-photo', run: clickPhoto(0.3, 0.6) },
  // 点中靠边的地方：裁剪窗口夹在照片边缘。
  { name: 'click-photo-edge', run: clickPhoto(0.97, 0.05) },
  { name: 'hover-story-at-edge', run: hoverCrop('Story') },
  { name: 'hover-banner-at-edge', run: hoverCrop('Banner') },
  { name: 'click-photo-center', run: clickPhoto(0.5, 0.5) },
  // 键盘：焦点在点上，箭头 0.01、Shift 加箭头 0.1。
  { name: 'point-focus', run: focusPoint() },
  { name: 'key-right', run: press('Focal point', 'ArrowRight') },
  { name: 'key-down', run: press('Focal point', 'ArrowDown') },
  { name: 'key-left', run: press('Focal point', 'ArrowLeft') },
  { name: 'key-up', run: press('Focal point', 'ArrowUp') },
  { name: 'key-shift-right', run: press('Focal point', 'Shift+ArrowRight') },
  { name: 'key-shift-down', run: press('Focal point', 'Shift+ArrowDown') },
  { name: 'key-shift-left', run: press('Focal point', 'Shift+ArrowLeft') },
  { name: 'key-shift-up', run: press('Focal point', 'Shift+ArrowUp') },
  // 其他键不动。
  { name: 'key-other-ignored', run: press('Focal point', 'a') },
  // 键盘夹在边缘：Shift+左、Shift+上各按够次数。
  { name: 'key-clamp-top-left', run: async (ctx) => {
    for (let i = 0; i < 10; i++)
      await ctx.key('Shift+ArrowLeft')
    for (let i = 0; i < 10; i++)
      await ctx.key('Shift+ArrowUp')
    await expectFocus(ctx.page, 'Focal point')
    await pause(ctx.page, 600)
  } },
  { name: 'key-clamp-bottom-right', run: async (ctx) => {
    for (let i = 0; i < 10; i++)
      await ctx.key('Shift+ArrowRight')
    for (let i = 0; i < 10; i++)
      await ctx.key('Shift+ArrowDown')
    await expectFocus(ctx.page, 'Focal point')
    await pause(ctx.page, 600)
  } },
  { name: 'key-back-from-corner', run: async (ctx) => {
    await ctx.key('Shift+ArrowLeft')
    await ctx.key('ArrowUp')
    await expectFocus(ctx.page, 'Focal point')
    await pause(ctx.page, 600)
  } },
  // 回到照片中间：点靠着边缘时重新聚焦会把 overflow-hidden 的照片框滚动（两边一样，但画面会错位），后面的 Tab 回来之前先离开边缘。
  { name: 'key-back-to-center', run: async (ctx) => {
    for (let i = 0; i < 4; i++)
      await ctx.key('Shift+ArrowLeft')
    for (let i = 0; i < 5; i++)
      await ctx.key('Shift+ArrowUp')
    await expectFocus(ctx.page, 'Focal point')
    await pause(ctx.page, 600)
  } },
  // Tab 到裁剪预览：聚焦就是选中（照片上画出窗口），带 focus-visible 的 ring。
  { name: 'tab-avatar', run: async (ctx) => {
    await ctx.key('Tab')
    await expectFocus(ctx.page, 'Avatar')
    await pause(ctx.page, 700)
  } },
  { name: 'tab-banner', run: async (ctx) => {
    await ctx.key('Tab')
    await expectFocus(ctx.page, 'Banner')
    await pause(ctx.page, 700)
  } },
  { name: 'tab-story', run: async (ctx) => {
    await ctx.key('Tab')
    await expectFocus(ctx.page, 'Story')
    await pause(ctx.page, 700)
  } },
  // 回到点上（Shift+Tab 三次），再 Tab 出去之后失焦：窗口消失。
  { name: 'shift-tab-back', run: async (ctx) => {
    await ctx.key('Shift+Tab')
    await ctx.key('Shift+Tab')
    await ctx.key('Shift+Tab')
    await expectFocus(ctx.page, 'Focal point')
    await pause(ctx.page, 700)
  } },
  // 键盘走了一圈之后再用鼠标拖点：点从当前位置移动，预览跟着。
  { name: 'drag-after-keyboard', run: async (ctx) => {
    await park(ctx)
    await ctx.drag(pointButton(ctx.root), 60, 40, { frames: 8, frameMs: 16 })
    await pause(ctx.page, 300)
  } },
])
