import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { LIGHT_FOCUS_RING_500 } from '../upstream-css.ts'

// upstreamCss：把 a11y-adjustments.json 里记录的 3 处对比度调整套到上游上，比较只看这些有意改动以外的部分。
// upstreamCss 里的聚焦环、图形颜色：a11y-adjustments.json 里记录的非文字对比度调整套到上游上，比较只看有意改动以外的部分。
export const options = defineStepOptions({
  box: { height: 420 },
  upstreamCss: `
    ${LIGHT_FOCUS_RING_500}
    html:not(.dark) .preview-surface .fill-sky-500.stroke-white { fill: oklch(58.8% 0.158 241.966) !important; }
    html:not(.dark) .preview-surface text.fill-zinc-400 { fill: oklch(44.2% 0.017 285.786) !important; }
    html.dark .preview-surface text.dark\\:fill-zinc-500 { fill: oklch(70.5% 0.015 286.067) !important; }
    html:not(.dark) .preview-surface text.fill-sky-600 { fill: oklch(50% 0.134 242.749) !important; }
    html:not(.dark) .preview-surface .bg-emerald-600 { background-color: oklch(50.8% 0.118 165.612) !important; }
    .preview-surface svg.absolute { left: 183px !important; top: 144px !important; }
  `,
})

// 最后一行不是对比度调整：上游线上页面里地图 svg 的 left/top 一直停在 SSR 时的 180px/150px（默认 view 360×300），
// 之后 view 量到 366×288 也不会写回 DOM（真实时钟、缩放窗口都一样；motion/react 不更新 style 里的静态 left/top）。
// 我们的 svg 按量到的尺寸定位（183px/144px，针正好在地图中心），所以把上游垫成同样的值，否则整张地图差 3px/6px。
// 无地图服务、无定位、无网络：地图是手画的 SVG，“查地址”只是一个 260ms 的定时器。
// 地图拖动、点击、方向键都会先把针抬起、地图用弹簧滑到最近的路边（rAF，假时钟）、再放下、260ms 后出地址；
// 每步用 advanceClock 推进到全部落定，再 finishAnimations 结束进出场动画。

const map = (root: Locator): Locator => root.getByRole('button', { name: /^Pickup map/ })
const confirm = (root: Locator): Locator => root.getByRole('button', { name: /^(Confirm pickup|Driver on the way)/ })

async function settle({ page }: StepContext): Promise<void> {
  await advanceClock(page, 1500)
  await finishAnimations(page)
}

// 指针操作后焦点在 body：聚焦地图再按键。
function keys(...list: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    const button = map(ctx.root)
    await button.waitFor({ state: 'attached' })
    await button.focus()
    for (const key of list) {
      await ctx.key(key)
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx)
  }
}

// 点地图上相对中心偏移 (dx, dy) 的位置。
function tapBy(dx: number, dy: number) {
  return async (ctx: StepContext): Promise<void> => {
    const box = await map(ctx.root).boundingBox()
    if (!box)
      throw new Error('找不到地图')
    await ctx.page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
    await settle(ctx)
  }
}

// 从地图中心按下，分帧拖 (dx, dy)；hold 为真时松手前先在原地停住，再松手。
function dragBy(dx: number, dy: number, options: { hold?: boolean } = {}) {
  const { hold = false } = options
  return async (ctx: StepContext): Promise<void> => {
    const { page } = ctx
    const box = await map(ctx.root).boundingBox()
    if (!box)
      throw new Error('找不到地图')
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    const frames = 10
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(x + (dx * i) / frames, y + (dy * i) / frames)
      await advanceClock(page, 40)
    }
    if (hold) {
      // 停在拖动中途：针抬起，地图跟手，还没有吸附。
      await advanceClock(page, 300)
      await finishAnimations(page)
      return
    }
    await page.mouse.up()
    await settle(ctx)
  }
}

export default defineSteps([
  { name: 'rest' },
  // 起点在 Grand Ave 上 (580, 700)；公园中心在 (681, 520)，按 0.62 的缩放换算成屏幕偏移。
  // 点公园中央：公园不接单，针落到旁边的路边。
  { name: 'tap-park', run: tapBy(63, -112) },
  // 点地图左上方：针移到那里最近的路边。
  { name: 'tap-curb', run: tapBy(-90, -70) },
  // 拖动地图后松手：吸附到最近的路边。
  { name: 'drag-place', run: dragBy(-120, 60) },
  // 拖到边缘外：地图被夹在镇子范围内。
  { name: 'drag-clamp', run: dragBy(900, 900) },
  { name: 'back-to-me', run: async (ctx) => {
    await ctx.click(ctx.root.getByRole('button', { name: 'Back to my location', exact: true }))
    await settle(ctx)
  } },
  // 键盘放在地图拖动之后：键盘用过之后再按下鼠标，文档站的 `scrollbar-width: thin` 会让我们的地图 svg 成为可聚焦的滚动容器，
  // 焦点从按钮挪到 svg，聚焦环消失；上游页面里焦点留在按钮上，环还在。这是文档站全局样式的差异，不是组件的问题。
  // 从“回到我的位置”出发，每次方向键走 64 个地图像素。
  { name: 'keys-arrow', run: keys('ArrowLeft', 'ArrowDown', 'ArrowDown') },
  { name: 'confirm', run: async (ctx) => {
    await ctx.click(confirm(ctx.root))
    await settle(ctx)
  } },
  // 确认之后再动地图，按钮变回 Confirm pickup。
  { name: 'keys-after-confirm', run: keys('ArrowRight') },
  // 拖到一半不松手：针抬起，按钮禁用，地址行是 “Move the map…”。
  { name: 'dragging', run: dragBy(60, 40, { hold: true }), check: 'info' },
])
