import type { Locator, Page } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'
import { LIGHT_FOCUS_RING_500, ZINC_400, ZINC_500 } from '../upstream-css.ts'

const EMERALD_700 = 'oklch(50.8% 0.118 165.612)'

// 卡片（照片 + 按钮行 + 刻度尺）约 488px 高，上下各留 16px 的余量。
// upstreamCss：把 a11y-adjustments.json 里记录的对比度调整套到上游上，比较只看有意改动以外的部分：
// 1. 刻度数字：亮色 zinc-400 → zinc-500，暗色 zinc-500 → zinc-400；
// 2. 刻度线：亮色 zinc-400（长）和 zinc-300（短）→ zinc-500，暗色短刻度 zinc-700 → zinc-500（暗色长刻度 zinc-500 不变）；
// 3. “Level” 徽章 emerald-600/90 → emerald-700/95；
// 4. 两个按钮的聚焦环：亮色 zinc-400 → zinc-500（暗色不变）；
// 5. 滑块聚焦环：上游画在带 mask-image 的元素上，被裁掉看不到。我们画在外层包装上；这里在上游的卡片（滑块的父元素）上用 ::after
//    在滑块的位置（卡片 p-4：左右下各 16px，高 h-12=48px，圆角 rounded-lg）画同样的 2px 环：亮色 zinc-500，暗色 zinc-400。
export const options = defineStepOptions({
  box: { height: 520 },
  upstreamCss: `
    html:not(.dark) .preview-surface [role="slider"] .text-zinc-400 { color: ${ZINC_500} !important; }
    html.dark .preview-surface [role="slider"] .dark\\:text-zinc-500 { color: ${ZINC_400} !important; }
    html:not(.dark) .preview-surface [role="slider"] .bg-zinc-400, html:not(.dark) .preview-surface [role="slider"] .bg-zinc-300 { background-color: ${ZINC_500} !important; }
    html.dark .preview-surface [role="slider"] .dark\\:bg-zinc-700 { background-color: ${ZINC_500} !important; }
    .preview-surface .bg-emerald-600\\/90 { background-color: color-mix(in oklab, ${EMERALD_700} 95%, transparent) !important; }
    ${LIGHT_FOCUS_RING_500}
    .preview-surface div:has(> [role="slider"]:focus-visible) { position: relative !important; }
    .preview-surface div:has(> [role="slider"]:focus-visible)::after { content: ''; position: absolute; left: 16px; right: 16px; bottom: 16px; height: 48px; border-radius: 8px; pointer-events: none; box-shadow: 0 0 0 2px ${ZINC_500}; }
    html.dark .preview-surface div:has(> [role="slider"]:focus-visible)::after { box-shadow: 0 0 0 2px ${ZINC_400}; }
  `,
})

// 角度是 motion 值（rAF，受假时钟控制）；弹簧 0.45s，每次操作之后推进假时钟让它落定。
// 网格、徽章颜色是 CSS 过渡（真实时间 200ms），操作之后真实等一会儿再截图。
// 松手速度用事件的 timeStamp（真实时间）：松手前真实停 200ms（超过 150ms 的窗口），两边都当作“放置”，可以 strict。
// 远程图片（Unsplash）两边都要加载完：第一步先等所有 img 完成。
// 已知残差：角度在 ±45 附近（照片转 40°–49°）和部分拖动状态下差异 0.01–0.05%，全部落在旋转后的照片边缘上。
// 实验确认：两边都加 will-change: transform（强制同样的合成方式）后这些步骤回到 0.00%，transform 字符串两边逐字相同，
// 所以是旋转层的光栅化方式不同，不是组件的问题。

const slider = (root: Locator): Locator => root.getByRole('slider', { name: 'Straighten' })
const button = (root: Locator, name: 'Auto' | 'Reset'): Locator => root.getByRole('button', { name, exact: true })

async function pause(page: Page, ms = 450): Promise<void> {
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

async function park({ page, root }: StepContext): Promise<void> {
  const box = await root.boundingBox()
  if (!box)
    throw new Error('找不到演示容器')
  await page.mouse.move(box.x + 4, box.y + 4)
}

// 焦点落在哪个元素上：按钮是文字，滑块是 aria-label，两边要一致。
async function expectFocus(page: Page, label: string): Promise<void> {
  const actual = await page.evaluate(() => {
    const el = document.activeElement
    if (!el || el === document.body)
      return 'BODY'
    return el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.tagName
  })
  if (actual !== label)
    throw new Error(`焦点应在 “${label}”，实际在 “${actual}”`)
}

async function settle(page: Page, ms = 1000): Promise<void> {
  await advanceClock(page, ms)
  await pause(page)
}

async function focusSlider(ctx: StepContext): Promise<void> {
  await park(ctx)
  const target = slider(ctx.root)
  await target.waitFor()
  // 先按一下键盘：之前是鼠标点的按钮，脚本聚焦不会匹配 :focus-visible，环不出现；按键之后聚焦才是键盘聚焦。
  await ctx.key('Shift')
  await target.focus()
  await expectFocus(ctx.page, 'Straighten')
  await advanceClock(ctx.page, 100)
  await pause(ctx.page, 300)
}

// 在滑块上按 (startFraction) 的横向位置按下，水平拖 dx；hold 为真时不松手。
function dragSlider(startFraction: number, dx: number, hold = false) {
  return async (ctx: StepContext): Promise<void> => {
    const { page } = ctx
    const box = await slider(ctx.root).boundingBox()
    if (!box)
      throw new Error('找不到滑块')
    const x = box.x + box.width * startFraction
    const y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    const frames = 12
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(x + (dx * i) / frames, y)
      await advanceClock(page, 16)
    }
    await pause(page, 220)
    if (!hold) {
      await page.mouse.up()
      await park(ctx)
      await settle(page)
    }
    else {
      await advanceClock(page, 100)
    }
  }
}

async function release(ctx: StepContext): Promise<void> {
  await ctx.up()
  await park(ctx)
  await settle(ctx.page)
}

function press(label: string, keyName: string, times = 1, wait = 100) {
  return async (ctx: StepContext): Promise<void> => {
    for (let i = 0; i < times; i++)
      await ctx.key(keyName)
    await expectFocus(ctx.page, label)
    await settle(ctx.page, wait)
  }
}

// 点按钮之后：焦点留在按钮上（按钮可能随即禁用），不查焦点由调用方决定。
function clickButton(name: 'Auto' | 'Reset', advance: number) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(button(ctx.root, name))
    await advanceClock(ctx.page, advance)
    if (advance >= 1000)
      await pause(ctx.page)
  }
}

export default defineSteps([
  { name: 'rest', run: imagesLoaded },
  { name: 'hover-auto', run: async ({ page, root, hover }) => {
    await hover(button(root, 'Auto'))
    await pause(page, 300)
  } },
  // Auto：角度从 0 弹到 -4.2（照片变水平）；中途帧只记录。
  { name: 'auto-mid', run: clickButton('Auto', 150), check: 'info' },
  { name: 'auto-settled', run: async (ctx) => {
    await park(ctx)
    await settle(ctx.page)
    await expectFocus(ctx.page, 'Auto')
  } },
  { name: 'hover-reset', run: async ({ page, root, hover }) => {
    await hover(button(root, 'Reset'))
    await pause(page, 300)
  } },
  // Reset：从 -4.2 回到 0，之后按钮禁用（焦点在被禁用的按钮上）。
  { name: 'reset-mid', run: clickButton('Reset', 150), check: 'info' },
  { name: 'reset-settled', run: async (ctx) => {
    await park(ctx)
    await settle(ctx.page)
    await expectFocus(ctx.page, 'BODY')
  } },
  // 键盘：焦点在滑块上，方向键 0.1°，Shift 加方向键 1°。
  { name: 'slider-focus', run: focusSlider },
  { name: 'key-right-x3', run: press('Straighten', 'ArrowRight', 3) },
  { name: 'key-up', run: press('Straighten', 'ArrowUp') },
  { name: 'key-left', run: press('Straighten', 'ArrowLeft') },
  { name: 'key-down', run: press('Straighten', 'ArrowDown') },
  { name: 'key-shift-right', run: press('Straighten', 'Shift+ArrowRight') },
  { name: 'key-shift-up', run: press('Straighten', 'Shift+ArrowUp') },
  { name: 'key-shift-left', run: press('Straighten', 'Shift+ArrowLeft') },
  { name: 'key-shift-down', run: press('Straighten', 'Shift+ArrowDown') },
  { name: 'key-other-ignored', run: press('Straighten', 'a') },
  // 0 和 Home 都回到 0（弹簧）。
  { name: 'key-zero', run: press('Straighten', '0', 1, 1000) },
  { name: 'key-shift-right-x5', run: press('Straighten', 'Shift+ArrowRight', 5) },
  { name: 'key-home', run: press('Straighten', 'Home', 1, 1000) },
  // 键盘走到 -4.2：照片水平，徽章变 Level，读数变绿。
  { name: 'key-to-level', run: async (ctx) => {
    for (let i = 0; i < 4; i++)
      await ctx.key('Shift+ArrowLeft')
    for (let i = 0; i < 2; i++)
      await ctx.key('ArrowLeft')
    await expectFocus(ctx.page, 'Straighten')
    await settle(ctx.page, 100)
  } },
  // 夹在 ±45：按够次数。
  { name: 'key-clamp-max', run: press('Straighten', 'Shift+ArrowRight', 50) },
  { name: 'key-clamp-min', run: press('Straighten', 'Shift+ArrowLeft', 95) },
  // Tab 到按钮：键盘聚焦环。Reset 可用（角度非 0）。
  { name: 'shift-tab-reset', run: press('Reset', 'Shift+Tab') },
  { name: 'shift-tab-auto', run: press('Auto', 'Shift+Tab') },
  // 键盘触发 Auto，之后 Tab 到 Reset 按 Enter：回到 0，聚焦的按钮随即禁用。
  { name: 'auto-by-keyboard', run: async (ctx) => {
    await ctx.key('Enter')
    await expectFocus(ctx.page, 'Auto')
    await settle(ctx.page)
  } },
  { name: 'tab-reset', run: press('Reset', 'Tab') },
  { name: 'reset-by-keyboard', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx.page)
    await expectFocus(ctx.page, 'BODY')
  } },
  // 鼠标拖滑块：往左拖是顺时针（角度增加），往右是逆时针；每 9px 一度。
  { name: 'drag-left-held', run: dragSlider(0.5, -90, true) },
  { name: 'drag-left-released', run: release },
  { name: 'drag-right-held', run: dragSlider(0.5, 180, true) },
  { name: 'drag-right-released', run: release },
  // 夹在 ±45：拖过头时超出的部分带阻力（最多多 3°），松手弹回 ±45。
  { name: 'drag-more-left', run: dragSlider(0.95, -400) },
  { name: 'drag-clamp-max-held', run: dragSlider(0.95, -400, true) },
  { name: 'drag-clamp-max-released', run: release },
  { name: 'drag-back-1', run: dragSlider(0.05, 400) },
  { name: 'drag-back-2', run: dragSlider(0.05, 400) },
  { name: 'drag-clamp-min-held', run: dragSlider(0.05, 400, true) },
  { name: 'drag-clamp-min-released', run: release },
  // 双击回到 0。
  { name: 'double-click-zero', run: async (ctx) => {
    await slider(ctx.root).dblclick()
    await park(ctx)
    await settle(ctx.page)
  } },
  // 贴近 0 松手吸附到 0（SNAP 0.6°）；稍远一点就留在原地。
  { name: 'snap-held', run: dragSlider(0.5, -5, true) },
  { name: 'snap-released', run: release },
  { name: 'no-snap-held', run: dragSlider(0.5, -8, true) },
  { name: 'no-snap-released', run: release },
])
