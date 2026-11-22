import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示是一张 440px 高的卡片，加上容器 32px 的内边距：504。
// upstreamCss：把 a11y-adjustments.json 里记录的 2 处对比度调整套到上游上，比较只看这些有意改动以外的部分
// （演示页里的提示文字；打开的菜单里未选中的图标，亮色 zinc-400 → 500）。
export const options = defineStepOptions({
  box: { height: 504 },
  upstreamCss: `
    html:not(.dark) .preview-surface p.text-xs.text-zinc-400 { color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface p.text-xs.dark\\:text-zinc-500 { color: oklch(70.5% 0.015 286.067) !important; }
    html:not(.dark) .preview-surface [role="menuitem"].text-zinc-400 { color: oklch(55.2% 0.016 285.938) !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态会累积（按住不放的步骤之间鼠标一直是按下的）。
// 菜单的弹簧、高亮的转动、标签的淡入淡出都是 motion 动画：每个步骤末尾 settle。
// 菜单的八个方向从顶部顺时针：Home、Inbox、Calendar、Files、Search、Compose、Profile、Settings。

const surface = (root: Locator): Locator => root.locator('.touch-none').first()
const menuButton = (root: Locator): Locator => root.getByRole('button', { name: 'Menu', exact: true })

async function settle({ page }: StepContext, ms = 600): Promise<void> {
  await advanceClock(page, ms)
  await finishAnimations(page)
  await page.waitForTimeout(400)
}

interface Point { x: number, y: number }

// 卡片在容器里居中，每次都重新量。
async function rect(root: Locator): Promise<{ x: number, y: number, w: number, h: number }> {
  const box = await surface(root).boundingBox()
  if (!box)
    throw new Error('找不到卡片')
  return { x: box.x, y: box.y, w: box.width, h: box.height }
}

// 在卡片里的 (x, y)（相对卡片左上角）。
async function at(ctx: StepContext, x: number, y: number): Promise<Point> {
  const r = await rect(ctx.root)
  return { x: r.x + x, y: r.y + y }
}

// 菜单盘的中心：按下点被推到离边缘 DISC + 8 = 120px 以内。
async function disc(ctx: StepContext, x: number, y: number): Promise<Point> {
  const r = await rect(ctx.root)
  const pad = 120
  return { x: r.x + Math.min(Math.max(x, pad), r.w - pad), y: r.y + Math.min(Math.max(y, pad), r.h - pad) }
}

// 指针停在卡片左下角的空白处（不在菜单盘和 Menu 按钮上）。
async function park(ctx: StepContext): Promise<void> {
  const p = await at(ctx, 40, 400)
  await ctx.page.mouse.move(p.x, p.y)
}

const CENTER = { x: 328, y: 220 }

// 按住 (x, y)：180ms 之后菜单出现。
function holdAt(x: number, y: number) {
  return async (ctx: StepContext): Promise<void> => {
    const p = await at(ctx, x, y)
    await ctx.page.mouse.move(p.x, p.y)
    await ctx.page.mouse.down()
    await advanceClock(ctx.page, 300)
    await settle(ctx)
  }
}

// 按住时把指针移到离菜单盘中心 (dx, dy) 的地方（菜单盘中心由按下点决定）。
function aimAt(x: number, y: number, dx: number, dy: number) {
  return async (ctx: StepContext): Promise<void> => {
    const c = await disc(ctx, x, y)
    await ctx.page.mouse.move(c.x + dx, c.y + dy)
    await advanceClock(ctx.page, 50)
    await settle(ctx)
  }
}

async function release(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.up()
  await park(ctx)
  await settle(ctx)
}

// 快速划出去：在 180ms 之前移出 FLICK（36px）之外，不出现菜单，只看方向。
function flick(dx: number, dy: number, frames = 4) {
  return async (ctx: StepContext): Promise<void> => {
    const p = await at(ctx, CENTER.x, CENTER.y)
    await ctx.page.mouse.move(p.x, p.y)
    await ctx.page.mouse.down()
    for (let i = 1; i <= frames; i++) {
      await ctx.page.mouse.move(p.x + (dx * i) / frames, p.y + (dy * i) / frames)
      await advanceClock(ctx.page, 16)
    }
    await ctx.page.mouse.up()
    await park(ctx)
  }
}

function rightClickAt(x: number, y: number) {
  return async (ctx: StepContext): Promise<void> => {
    const p = await at(ctx, x, y)
    await ctx.page.mouse.move(p.x, p.y)
    await ctx.page.mouse.click(p.x, p.y, { button: 'right' })
    await advanceClock(ctx.page, 100)
    await settle(ctx)
  }
}

// 右键打开的菜单是“粘住”的：指针移动就选中，点一下就确认。
function stickyAim(x: number, y: number, dx: number, dy: number) {
  return async (ctx: StepContext): Promise<void> => {
    const c = await disc(ctx, x, y)
    await ctx.page.mouse.move(c.x + dx, c.y + dy)
    await advanceClock(ctx.page, 50)
    await settle(ctx)
  }
}

function stickyClick(x: number, y: number, dx: number, dy: number) {
  return async (ctx: StepContext): Promise<void> => {
    const c = await disc(ctx, x, y)
    await ctx.page.mouse.move(c.x + dx, c.y + dy)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
    await park(ctx)
    await settle(ctx)
  }
}

// 两边的焦点必须在同一个元素上：菜单（role=menu）或 Menu 按钮。
async function expectFocus(ctx: StepContext, expected: 'menu' | 'Menu'): Promise<void> {
  const found = await ctx.page.evaluate(() => {
    const el = document.activeElement
    return el?.getAttribute('role') ?? el?.textContent?.trim() ?? el?.tagName
  })
  if (found !== expected)
    throw new Error(`${ctx.side} 的焦点在 ${found}，应该在 ${expected}`)
}

// 聚焦 Menu 按钮（指针操作后焦点留在 body），按一串键，再核对焦点。
function keysFromButton(list: string[], focus: 'menu' | 'Menu') {
  return async (ctx: StepContext): Promise<void> => {
    await park(ctx)
    await menuButton(ctx.root).focus()
    for (const key of list) {
      await ctx.key(key)
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx)
    await expectFocus(ctx, focus)
  }
}

function keys(list: string[], focus: 'menu' | 'Menu') {
  return async (ctx: StepContext): Promise<void> => {
    for (const key of list) {
      await ctx.key(key)
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx)
    await expectFocus(ctx, focus)
  }
}

export default defineSteps([
  { name: 'rest', run: async ({ page }) => advanceClock(page, 100) },

  // 按住不动 180ms：菜单出现在按下点，什么都没选中。
  { name: 'hold-open', run: holdAt(CENTER.x, CENTER.y) },
  // 按住时往八个方向移（超过 24px 的死区），对应的扇形高亮、中心写出名字、指针的小刻度对准方向。
  { name: 'aim-north', run: aimAt(CENTER.x, CENTER.y, 0, -60) },
  { name: 'aim-northeast', run: aimAt(CENTER.x, CENTER.y, 45, -45) },
  { name: 'aim-east', run: aimAt(CENTER.x, CENTER.y, 60, 0) },
  { name: 'aim-southeast', run: aimAt(CENTER.x, CENTER.y, 45, 45) },
  { name: 'aim-south', run: aimAt(CENTER.x, CENTER.y, 0, 60) },
  { name: 'aim-southwest', run: aimAt(CENTER.x, CENTER.y, -45, 45) },
  { name: 'aim-west', run: aimAt(CENTER.x, CENTER.y, -60, 0) },
  { name: 'aim-northwest', run: aimAt(CENTER.x, CENTER.y, -45, -45) },
  // 回到死区：没有选中，高亮淡出，小刻度隐藏。
  { name: 'aim-dead-zone', run: aimAt(CENTER.x, CENTER.y, 10, 5) },
  // 移到东边（Calendar）松手：选中，菜单淡出，左上角的标签换成 Calendar。
  { name: 'aim-east-again', run: aimAt(CENTER.x, CENTER.y, 60, 0) },
  { name: 'release-select', run: release },

  // 按住后在死区里松手：取消，标签不变。
  { name: 'hold-cancel-open', run: holdAt(CENTER.x, CENTER.y) },
  { name: 'cancel-aim-south', run: aimAt(CENTER.x, CENTER.y, 0, 60) },
  { name: 'cancel-back-to-centre', run: aimAt(CENTER.x, CENTER.y, 0, 0) },
  { name: 'release-cancel', run: release },

  // 按在左上角：菜单盘被推到离边缘 120px 的地方。
  { name: 'hold-corner-open', run: holdAt(40, 40) },
  { name: 'corner-aim-profile', run: aimAt(40, 40, -60, 0) },
  { name: 'corner-release-select', run: release },

  // 划动（不出现菜单）：180ms 之前走出 36px，方向决定选哪一个，松手后在终点旁闪出名字。
  { name: 'flick-northwest', run: flick(-50, -50), advance: 200, check: 'info' },
  { name: 'flick-settled', run: settle },
  // 走不到 36px 就松手：什么都不选。
  { name: 'flick-too-short', run: flick(0, 20, 2) },
  { name: 'flick-too-short-settled', run: settle },
  // 慢慢划：超过 180ms 菜单出现（中途出现，不再算划动），松手选中。
  {
    name: 'slow-stroke-opens-menu',
    run: async (ctx) => {
      const p = await at(ctx, CENTER.x, CENTER.y)
      await ctx.page.mouse.move(p.x, p.y)
      await ctx.page.mouse.down()
      for (let i = 1; i <= 5; i++) {
        await ctx.page.mouse.move(p.x + 4 * i, p.y - 4 * i)
        await advanceClock(ctx.page, 80)
      }
      await settle(ctx)
    },
  },
  { name: 'slow-stroke-release', run: release },

  // 右键：菜单出现在点击处，不用按住。移动就选中，点一下确认。
  { name: 'context-open', run: rightClickAt(CENTER.x, CENTER.y) },
  { name: 'sticky-aim-west', run: stickyAim(CENTER.x, CENTER.y, -60, 0) },
  { name: 'sticky-click-select', run: stickyClick(CENTER.x, CENTER.y, -60, 0) },
  // 右键打开后点在死区里：取消。
  { name: 'context-open-again', run: rightClickAt(CENTER.x, CENTER.y) },
  { name: 'sticky-aim-north', run: stickyAim(CENTER.x, CENTER.y, 0, -60) },
  { name: 'sticky-click-cancel', run: stickyClick(CENTER.x, CENTER.y, 0, 0) },

  // 键盘：Menu 按钮打开菜单并聚焦它，第一项选中。
  { name: 'keyboard-open', run: keysFromButton(['Enter'], 'menu') },
  { name: 'keyboard-arrow-right-twice', run: keys(['ArrowRight', 'ArrowRight'], 'menu') },
  // 从第三项往回走三步，绕过顶部到最后一项。
  { name: 'keyboard-arrow-up-wraps', run: keys(['ArrowUp', 'ArrowUp', 'ArrowUp'], 'menu') },
  // Escape：关闭，焦点回到 Menu 按钮。
  { name: 'keyboard-escape', run: keys(['Escape'], 'Menu') },
  // 数字键直接选第 N 项。
  { name: 'keyboard-digit-6', run: keysFromButton(['Enter', '6'], 'Menu') },
  // 方向键加 Enter 确认。
  { name: 'keyboard-down-enter', run: keysFromButton(['Enter', 'ArrowDown', 'Enter'], 'Menu') },
])
