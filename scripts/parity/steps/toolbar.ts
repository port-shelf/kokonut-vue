import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// upstreamCss：把 a11y-adjustments.json 里记录的 4 处调整套到上游上（子工具菜单里未选中项的快捷键 kbd，opacity-70 → 80；
// 亮色的拖动把手、子菜单小三角、聚焦环 zinc-400 → 500），比较只看这些有意改动以外的部分。
export const options = defineStepOptions({
  upstreamCss: `
    .preview-surface [role="menuitemradio"].text-zinc-600 kbd { opacity: 0.8 !important; }
    html:not(.dark) .preview-surface button[aria-label="Move toolbar"].text-zinc-400:not(:hover) { color: oklch(55.2% 0.016 285.938) !important; }
    html:not(.dark) .preview-surface button[aria-haspopup="menu"].text-zinc-400:not(:hover) { color: oklch(55.2% 0.016 285.938) !important; }
    html:not(.dark) .preview-surface .focus-visible\\:ring-zinc-400:focus-visible { --tw-ring-color: oklch(55.2% 0.016 285.938) !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态会累积。
// 滑动的底板、停靠的弹簧、布局动画、气泡进出场都是 motion 动画：每个步骤末尾 settle。

const tool = (root: Locator, id: string): Locator => root.locator(`[data-slot="${id}"] [data-dock-item]`)
const grip = (root: Locator): Locator => root.getByRole('button', { name: 'Move toolbar' })
const moreShapes = (root: Locator): Locator => root.getByRole('button', { name: 'More shapes' })
const menuItem = (root: Locator, name: string): Locator => root.getByRole('menuitemradio', { name })

async function settle({ page }: StepContext, ms = 600): Promise<void> {
  await advanceClock(page, ms)
  await finishAnimations(page)
  await page.waitForTimeout(400)
}

// 指针停在画布左上角的空白处（还在画布里，快捷键照常生效）。
// 指针留在按钮上时，Chrome 会在布局变化后补发 pointerenter，两边补发的时机不同，会随机多出或少掉提示气泡（工具的假象，不是组件的差异）。
async function park({ page, root }: StepContext): Promise<void> {
  const box = await root.boundingBox()
  if (!box)
    throw new Error('找不到容器')
  await page.mouse.move(box.x + 40, box.y + 40)
}

function hoverTool(id: string) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.hover(tool(ctx.root, id))
    // 气泡 400ms 后才出现。
    await settle(ctx, 700)
  }
}

function clickTool(id: string) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(tool(ctx.root, id))
    await park(ctx)
    await advanceClock(ctx.page, 100)
    await settle(ctx)
  }
}

// 聚焦某个按钮后按一串键；指针操作后焦点留在 body，要先聚焦。
function keysOn(locate: (root: Locator) => Locator, list: string[], wait = 100) {
  return async (ctx: StepContext): Promise<void> => {
    await locate(ctx.root).focus()
    for (const key of list) {
      await ctx.key(key)
      await advanceClock(ctx.page, wait)
    }
    await settle(ctx, 700)
  }
}

function keys(list: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    for (const key of list) {
      await ctx.key(key)
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx, 700)
  }
}

// 长按有子工具的按钮：350ms 后菜单打开，松手那一下的点击被吞掉。
async function longPressShapes(ctx: StepContext): Promise<void> {
  await ctx.down(tool(ctx.root, 'shapes'))
  await advanceClock(ctx.page, 450)
  await ctx.up()
  await park(ctx)
  await settle(ctx)
}

// 抓住手柄拖到 (dx, dy)，在终点同一位置多发几次 pointermove 让释放速度归零，松手后停靠。
function throwGrip(dx: number, dy: number) {
  return async (ctx: StepContext): Promise<void> => {
    const handle = grip(ctx.root)
    const box = await handle.boundingBox()
    if (!box)
      throw new Error('找不到手柄')
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await ctx.page.mouse.move(x, y)
    await ctx.page.mouse.down()
    for (let i = 1; i <= 10; i++) {
      await ctx.page.mouse.move(x + (dx * i) / 10, y + (dy * i) / 10)
      await advanceClock(ctx.page, 40)
    }
    for (let i = 0; i < 12; i++) {
      await ctx.page.mouse.move(x + dx, y + dy)
      await ctx.page.waitForTimeout(20)
    }
    await advanceClock(ctx.page, 150)
    await ctx.page.mouse.up()
    await park(ctx)
    await settle(ctx, 1200)
  }
}

export default defineSteps([
  // 加载后画布被套上固定盒子，ResizeObserver 在真实时间里才触发，写进动效值的位置要再推进几帧才渲染出来；
  // 不推进的话截图可能停在盒子变小之前的位置（只影响我们这边，随机出现，是工具的时序问题）。
  { name: 'rest', run: async ({ page }) => advanceClock(page, 100) },
  // 悬停 400ms 后出现提示气泡（工具名加快捷键）。
  { name: 'hover-tip', run: hoverTool('hand') },
  // 点击：底板滑到 Hand。
  { name: 'click-hand', run: clickTool('hand') },
  // 快捷键 P：焦点在画布里的按钮上，按键立即切换（不动画）。
  { name: 'shortcut-pen', run: keys(['p']) },
  { name: 'shortcut-text', run: keys(['t']) },
  // 快捷键选中子工具：O 是 Shapes 里的椭圆，Shapes 按钮改显示椭圆。
  { name: 'shortcut-ellipse', run: keys(['o']) },
  // 点“更多”小三角打开菜单，点外面（画布空白）关闭。
  { name: 'more-open', run: async (ctx) => {
    await ctx.click(moreShapes(ctx.root))
    await settle(ctx)
  } },
  { name: 'outside-close', run: async (ctx) => {
    const box = await ctx.root.boundingBox()
    if (!box)
      throw new Error('找不到容器')
    await ctx.page.mouse.move(box.x + 40, box.y + 40)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
    await settle(ctx)
  } },
  // 长按 Shapes 按钮打开菜单，再点 Line。
  { name: 'long-press-open', run: longPressShapes },
  { name: 'flyout-pick-line', run: async (ctx) => {
    await ctx.click(menuItem(ctx.root, 'Line'))
    await park(ctx)
    await settle(ctx)
  } },
  // 键盘：垂直于工具条的方向键打开菜单，焦点进入已选项，上下方向键移动，Escape 关闭并把焦点还给按钮。
  { name: 'key-flyout-open', run: keysOn(root => tool(root, 'shapes'), ['ArrowUp']) },
  { name: 'key-flyout-nav', run: keys(['ArrowUp', 'ArrowUp']) },
  { name: 'key-flyout-end-home', run: keys(['End', 'Home']) },
  { name: 'key-flyout-enter', run: keys(['Enter']) },
  { name: 'key-flyout-reopen-escape', run: async (ctx) => {
    await ctx.key('ArrowUp')
    await advanceClock(ctx.page, 100)
    await ctx.key('Escape')
    await settle(ctx, 700)
  } },
  // 漫游焦点：方向键沿工具条移动，Home/End 到头尾。
  { name: 'roving-right', run: keysOn(root => tool(root, 'select'), ['ArrowRight', 'ArrowRight']) },
  { name: 'roving-end', run: keys(['End']) },
  { name: 'roving-wrap', run: keys(['ArrowRight']) },
  // 从手柄走到 Pen（三下方向键），再按 Home 回到手柄。
  { name: 'roving-home', run: keys(['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'Home']) },
  // 手柄上按 Enter：停靠到下一个边（左），工具条转成竖的。
  { name: 'grip-enter-left', run: keysOn(root => grip(root), ['Enter']) },
  { name: 'vertical-flyout', run: keysOn(root => tool(root, 'shapes'), ['ArrowRight']) },
  { name: 'vertical-flyout-close', run: keys(['Escape']) },
  { name: 'vertical-roving', run: keys(['ArrowDown', 'ArrowDown']) },
  { name: 'grip-enter-top', run: keysOn(root => grip(root), ['Space']) },
  { name: 'grip-enter-right', run: keysOn(root => grip(root), ['Enter']) },
  { name: 'grip-enter-bottom', run: keysOn(root => grip(root), ['Enter']) },
  // 拖动：抓住手柄拖到上方、松手，停靠到上边。
  { name: 'drag-to-top', run: throwGrip(0, -250) },
  { name: 'drag-to-right', run: throwGrip(420, 120) },
  { name: 'drag-to-bottom', run: throwGrip(-300, 260) },
  // 拖到画布中间不够靠边，也会停靠到最近的边（这里是左边）。
  { name: 'drag-to-left', run: throwGrip(-420, -100) },
])
