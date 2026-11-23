import type { Locator, Page } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { LIGHT_FOCUS_RING_500, ZINC_500 } from '../upstream-css.ts'

// 演示（整张唱片式的联系表，3 条胶片 + 页脚）约 590px 高，默认的 400px 装不下；放大镜贴着最下面一行的边时伸出格子 68px，仍在 600 以内。
// upstreamCss：把 a11y-adjustments.json 里记录的 5 处调整套到上游上，比较只看这些有意改动以外的部分：
// 1. Loupe 按钮聚焦环 zinc-400 → zinc-500（亮暗都改，暗色按下的 zinc-100 填充贴着 zinc-400 只有 2.39）；
// 2. Clear、Export 聚焦环亮色 zinc-400 → zinc-500（暗色保留 zinc-400）；
// 3. 导出后 “Sent to edit” 的亮色填充 emerald-600 → emerald-700；
// 4. 挑中的圈、淘汰的叉加 1px 黑色外描边（我们用 drop-shadow 四方向叠加，上游套同样的 filter）。
export const options = defineStepOptions({
  box: { height: 600 },
  upstreamCss: `
    ${LIGHT_FOCUS_RING_500}
    html.dark .preview-surface button[aria-pressed].focus-visible\\:ring-zinc-400:focus-visible { --tw-ring-color: ${ZINC_500} !important; }
    html:not(.dark) .preview-surface .bg-emerald-600 { background-color: oklch(50.8% 0.118 165.612) !important; }
    .preview-surface svg.text-red-600 { filter: drop-shadow(1px 0 0 #000) drop-shadow(-1px 0 0 #000) drop-shadow(0 1px 0 #000) drop-shadow(0 -1px 0 #000) !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态累积。初始标记：13 挑中、17 淘汰、20 挑中。
// 挑中的圈由 motion 画出（0.32s，pathLength），中途帧用 info；落定后的状态用 strict，末尾 finishAnimations。
// 鼠标操作后先把鼠标停到演示里的空白处，再做键盘步骤，用定位器聚焦，再按一个无害的键（Shift）让 focus-visible 的环出现。

const frameButton = (root: Locator, n: number): Locator => root.getByRole('button', { name: new RegExp(`^Frame ${n}:`) })
const loupeButton = (root: Locator): Locator => root.getByRole('button', { name: 'Loupe' })
const clearButton = (root: Locator): Locator => root.getByRole('button', { name: 'Clear', exact: true })
const exportButton = (root: Locator): Locator => root.getByRole('button', { name: /^(Export \d+|Sent to edit)$/ })

async function settle(page: Page): Promise<void> {
  await advanceClock(page, 600)
  await finishAnimations(page)
}

// 鼠标移到演示里的空白处（容器左上角内侧，卡片外）。
async function park({ page, root }: StepContext): Promise<void> {
  const box = await root.boundingBox()
  if (!box)
    throw new Error('找不到演示容器')
  await page.mouse.move(box.x + 4, box.y + 4)
}

// 断言焦点落在哪，两边都要一致：按钮的可访问名称（帧按钮带标记状态）或文字，否则标签名。
async function expectFocus(page: Page, expected: string): Promise<void> {
  const actual = await page.evaluate(() => {
    const el = document.activeElement
    if (el === document.body)
      return 'BODY'
    return el?.getAttribute('aria-label') ?? el?.textContent?.trim() ?? el?.tagName
  })
  if (actual !== expected)
    throw new Error(`焦点应在 “${expected}”，实际在 “${actual}”`)
}

async function focusFixup(page: Page): Promise<void> {
  await page.evaluate(() => document.body.getBoundingClientRect().height)
  await page.waitForTimeout(100)
}

async function imagesLoaded({ page, root }: StepContext): Promise<void> {
  await frameButton(root, 12).waitFor()
  // 格子里的图是 CSS background-image：在页面里用 new Image() 预加载同样的地址，全部加载完再继续。
  await page.waitForFunction(async () => {
    const urls = new Set<string>()
    for (const el of document.querySelectorAll('.preview-surface *, .stage *')) {
      const m = /url\("?([^")]+)"?\)/.exec(getComputedStyle(el).backgroundImage)
      if (m)
        urls.add(m[1])
    }
    if (urls.size === 0)
      return false
    const results = await Promise.all([...urls].map(src => new Promise<boolean>((resolve) => {
      const img = new Image()
      img.onload = () => resolve(img.naturalWidth > 0)
      img.onerror = () => resolve(false)
      img.src = src
    })))
    return results.every(Boolean)
  }, undefined, { timeout: 30_000 })
  await page.waitForTimeout(400)
}

// 鼠标悬停在某一格的中心：放大镜出现。
function hoverFrame(n: number) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.hover(frameButton(ctx.root, n))
    await settle(ctx.page)
  }
}

// 鼠标移到某一格靠边的位置（离角 24px，再近放大镜会伸出 720 宽的容器被裁掉）：正数从左上角量，负数从右下角量。
function hoverFrameAt(n: number, dx: number, dy: number) {
  return async (ctx: StepContext): Promise<void> => {
    const box = await frameButton(ctx.root, n).boundingBox()
    if (!box)
      throw new Error('找不到格子')
    await ctx.page.mouse.move(dx >= 0 ? box.x + dx : box.x + box.width + dx, dy >= 0 ? box.y + dy : box.y + box.height + dy)
    await settle(ctx.page)
  }
}

// 点一格：中途帧（圈画到一半）用 info，落定用 strict。
function clickFrame(n: number, mid: boolean, expected: string) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(frameButton(ctx.root, n))
    await expectFocus(ctx.page, expected)
    if (mid)
      await advanceClock(ctx.page, 150)
    else
      await settle(ctx.page)
  }
}

function focusFrame(n: number, expected: string) {
  return async (ctx: StepContext): Promise<void> => {
    await park(ctx)
    const target = frameButton(ctx.root, n)
    await target.waitFor()
    await target.focus()
    await ctx.key('Shift')
    await expectFocus(ctx.page, expected)
    await settle(ctx.page)
  }
}

function press(keyName: string, expected: string) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.key(keyName)
    await expectFocus(ctx.page, expected)
    await settle(ctx.page)
  }
}

function focusButton(pick: (root: Locator) => Locator, expected: string) {
  return async (ctx: StepContext): Promise<void> => {
    await park(ctx)
    const target = pick(ctx.root)
    await target.waitFor()
    await target.focus()
    await ctx.key('Shift')
    await expectFocus(ctx.page, expected)
    await settle(ctx.page)
  }
}

function hoverButton(pick: (root: Locator) => Locator) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.hover(pick(ctx.root))
    await settle(ctx.page)
  }
}

function clickButton(pick: (root: Locator) => Locator, expected: string) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(pick(ctx.root))
    await expectFocus(ctx.page, expected)
    await settle(ctx.page)
  }
}

async function parkAndSettle(ctx: StepContext): Promise<void> {
  await park(ctx)
  await settle(ctx.page)
}

export default defineSteps([
  { name: 'rest', run: imagesLoaded },
  // 放大镜：悬停格子中心、靠角的位置，以及悬停在已挑中的格子上。
  { name: 'loupe-hover-center', run: hoverFrame(12) },
  { name: 'loupe-hover-edge-top-left', run: hoverFrameAt(12, 24, 24) },
  { name: 'loupe-hover-edge-bottom-right', run: hoverFrameAt(23, -24, -24) },
  { name: 'loupe-hover-picked-frame', run: hoverFrame(13) },
  { name: 'rest-after-hover', run: parkAndSettle },
  // 鼠标点格子：挑中（圈）→ 淘汰（叉）→ 取消。
  { name: 'click-pick-mid', check: 'info', run: clickFrame(14, true, 'Frame 14: Hills in fog, picked') },
  { name: 'click-pick', run: async (ctx) => {
    await settle(ctx.page)
  } },
  { name: 'click-reject-mid', check: 'info', run: clickFrame(14, true, 'Frame 14: Hills in fog, struck') },
  { name: 'click-reject', run: async (ctx) => {
    await settle(ctx.page)
  } },
  { name: 'click-unmark', run: clickFrame(14, false, 'Frame 14: Hills in fog') },
  { name: 'rest-after-clicks', run: parkAndSettle },
  // 键盘：p 挑中 / 取消，x 淘汰 / 取消，Backspace 清除，其他键不动，Enter 和空格按顺序点一遍。
  { name: 'frame-focus', run: focusFrame(15, 'Frame 15: Hills in fog, tighter') },
  { name: 'key-p-pick-mid', check: 'info', run: async (ctx) => {
    await ctx.key('p')
    await expectFocus(ctx.page, 'Frame 15: Hills in fog, tighter, picked')
    await advanceClock(ctx.page, 150)
  } },
  { name: 'key-p-pick', run: async (ctx) => {
    await settle(ctx.page)
  } },
  { name: 'key-p-unpick', run: press('p', 'Frame 15: Hills in fog, tighter') },
  { name: 'key-x-reject', run: press('x', 'Frame 15: Hills in fog, tighter, struck') },
  { name: 'key-x-unreject', run: press('x', 'Frame 15: Hills in fog, tighter') },
  { name: 'key-p-pick-again', run: press('p', 'Frame 15: Hills in fog, tighter, picked') },
  { name: 'key-backspace-clears', run: press('Backspace', 'Frame 15: Hills in fog, tighter') },
  { name: 'key-other-ignored', run: press('a', 'Frame 15: Hills in fog, tighter') },
  { name: 'key-p-pick-for-switch', run: press('p', 'Frame 15: Hills in fog, tighter, picked') },
  { name: 'key-x-over-pick-switches', run: press('x', 'Frame 15: Hills in fog, tighter, struck') },
  { name: 'key-p-over-reject-switches', run: press('p', 'Frame 15: Hills in fog, tighter, picked') },
  { name: 'key-enter-cycles-to-reject', run: press('Enter', 'Frame 15: Hills in fog, tighter, struck') },
  { name: 'key-space-cycles-to-none', run: press('Space', 'Frame 15: Hills in fog, tighter') },
  { name: 'key-enter-picks', run: press('Enter', 'Frame 15: Hills in fog, tighter, picked') },
  { name: 'key-backspace-clears-again', run: press('Backspace', 'Frame 15: Hills in fog, tighter') },
  // Loupe 开关：鼠标关掉，悬停格子不再出现放大镜，再用键盘打开。
  { name: 'loupe-click-off', run: clickButton(loupeButton, 'Loupe') },
  { name: 'loupe-off-hover-frame', run: hoverFrame(12) },
  { name: 'loupe-off-hover-button', run: hoverButton(loupeButton) },
  { name: 'loupe-off-focus', run: focusButton(loupeButton, 'Loupe') },
  { name: 'loupe-key-on', run: press('Enter', 'Loupe') },
  { name: 'loupe-on-hover-frame', run: hoverFrame(18) },
  { name: 'loupe-on-focus', run: focusButton(loupeButton, 'Loupe') },
  // 导出：点 Export 变成 “Sent to edit”，再标记一格就复位。
  { name: 'export-hover', run: hoverButton(exportButton) },
  { name: 'export-focus', run: focusButton(exportButton, 'Export 2') },
  { name: 'export-key-enter', run: press('Enter', 'Sent to edit') },
  { name: 'export-sent-focused', run: parkAndSettle },
  { name: 'export-sent-hover', run: hoverButton(exportButton) },
  { name: 'export-reset-by-mark', run: async (ctx) => {
    await focusFrame(15, 'Frame 15: Hills in fog, tighter')(ctx)
    await press('p', 'Frame 15: Hills in fog, tighter, picked')(ctx)
  } },
  { name: 'export-click', run: clickButton(exportButton, 'Sent to edit') },
  // Clear：聚焦环、悬停、键盘清除（按钮禁用后焦点落点两边一致）。
  { name: 'clear-hover', run: hoverButton(clearButton) },
  { name: 'clear-focus', run: focusButton(clearButton, 'Clear') },
  // 按钮变成禁用后，Chrome 在下一次样式和布局更新时把焦点移到 body（两边都一样）；
  // 假时钟下这次更新什么时候发生不确定，所以先强制一次布局再断言。
  { name: 'clear-key-enter', run: async (ctx) => {
    await ctx.key('Enter')
    await focusFixup(ctx.page)
    await expectFocus(ctx.page, 'BODY')
    await settle(ctx.page)
  } },
  // 全部清空后：Clear 和 Export 都禁用；再用鼠标挑两格、鼠标点 Clear。
  { name: 'cleared-hover-frame', run: hoverFrame(21) },
  { name: 'cleared-click-pick-a', run: clickFrame(21, false, 'Frame 21: Pine forest, light through trunks, picked') },
  { name: 'cleared-click-pick-b', run: clickFrame(22, false, 'Frame 22: Valley road, picked') },
  { name: 'clear-click', run: async (ctx) => {
    await ctx.click(clearButton(ctx.root))
    await focusFixup(ctx.page)
    await expectFocus(ctx.page, 'BODY')
    await settle(ctx.page)
  } },
])
