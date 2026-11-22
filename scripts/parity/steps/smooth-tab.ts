import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// upstreamCss：把 a11y-adjustments.json 里记录的 3 处对比度调整套到上游上，比较只看这些有意改动以外的部分
// （未选中标签 zinc-500 → 600，悬停时本来就是 zinc-900；统计卡小标题 zinc-500 → 600；活动时间 zinc-400 → 500）。
export const options = defineStepOptions({
  upstreamCss: `
    html:not(.dark) .preview-surface [role="tab"]:not(:hover) { color: oklch(44.2% 0.017 285.786) !important; }
    html:not(.dark) .preview-surface p.text-\\[11px\\] { color: oklch(44.2% 0.017 285.786) !important; }
    html:not(.dark) .preview-surface span.text-zinc-400.tabular-nums { color: oklch(55.2% 0.016 285.938) !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态会累积。
// 指示器、面板轨道、面板透明度都是 MotionValue + 弹簧（rAF，假时钟），每步先推进假时钟让弹簧落定。
// 拖动的松手速度来自事件的 timeStamp（真实时间）：松手前在原地多发几次 pointermove 并等真实时间，速度衰减到 0，
// 两边都是“放置”，可以 strict；不停就松手的甩动，速度由真实时间决定，只用 info。

const tab = (root: Locator, name: string): Locator => root.getByRole('tab', { name, exact: true })
const panelArea = (root: Locator): Locator => root.locator('.touch-pan-y')

async function settle({ page }: StepContext, ms = 1000): Promise<void> {
  await advanceClock(page, ms)
  await finishAnimations(page)
  await page.waitForTimeout(300)
}

// 指针停在演示容器左上角的空白处，避免悬停影响标签颜色。
async function park({ page, root }: StepContext): Promise<void> {
  const box = await root.boundingBox()
  if (!box)
    throw new Error('找不到容器')
  await page.mouse.move(box.x + 10, box.y + 10)
}

function clickTab(name: string) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(tab(ctx.root, name))
    await park(ctx)
    await settle(ctx)
  }
}

// 聚焦某个标签后按一串键；指针操作后焦点留在 body，要先聚焦。
function keysOn(name: string, list: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    await tab(ctx.root, name).focus()
    for (const key of list) {
      await ctx.key(key)
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx)
  }
}

function keys(list: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    for (const key of list) {
      await ctx.key(key)
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx)
  }
}

// 从面板中心按下，分帧水平拖 dx 像素；hold 为真时停在终点不松手（截拖动中途的状态），
// pause 为真时松手前原地停住让速度归零，frameMs 小就是甩动。
function dragPanel(dx: number, options: { frames?: number, frameMs?: number, pause?: boolean, release?: boolean } = {}) {
  const { frames = 10, frameMs = 40, pause = true, release = true } = options
  return async (ctx: StepContext): Promise<void> => {
    const { page } = ctx
    const box = await panelArea(ctx.root).boundingBox()
    if (!box)
      throw new Error('找不到面板')
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(x + (dx * i) / frames, y)
      await advanceClock(page, frameMs)
    }
    if (pause) {
      for (let i = 0; i < 14; i++) {
        await page.mouse.move(x + dx, y)
        await page.waitForTimeout(20)
      }
    }
    if (release) {
      await page.mouse.up()
      await park(ctx)
    }
    await settle(ctx)
  }
}

// 上一步按住没松手：松开鼠标（指针还在面板上，松手后位置停靠回最近的标签）。
async function releaseDrag(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.up()
  await park(ctx)
  await settle(ctx)
}

export default defineSteps([
  { name: 'rest' },
  // 悬停未选中的标签：文字变深。
  { name: 'hover-tab', run: async (ctx) => {
    await ctx.hover(tab(ctx.root, 'Members'))
    await settle(ctx, 300)
  } },
  // 点击：指示器和面板一起滑到 Activity。
  { name: 'click-activity', run: clickTab('Activity') },
  { name: 'click-billing', run: clickTab('Billing') },
  { name: 'click-overview', run: clickTab('Overview') },
  // 键盘：方向键移动焦点并选中，Home / End 到头尾，两端循环。
  { name: 'key-arrow-right', run: keysOn('Overview', ['ArrowRight']) },
  { name: 'key-end', run: keys(['End']) },
  { name: 'key-arrow-right-wrap', run: keys(['ArrowRight']) },
  { name: 'key-arrow-left-wrap', run: keys(['ArrowLeft']) },
  { name: 'key-home', run: keys(['Home']) },
  { name: 'key-arrow-left-twice', run: keysOn('Overview', ['ArrowLeft', 'ArrowLeft']) },
  // 拖动停在中途不松手：指示器、标签文字、面板透明度都跟着手走。
  { name: 'drag-hold-half', run: dragPanel(-170, { release: false }) },
  { name: 'drag-release-back', run: releaseDrag },
  // 拖过一半再松手：换到下一个标签。
  { name: 'drag-next', run: dragPanel(-260) },
  // 往回拖过一半：回到上一个标签。
  { name: 'drag-prev', run: dragPanel(280) },
  // 在第一个标签上继续往右拖：橡皮筋，指示器被压扁在墙边。
  { name: 'rubber-band-hold', run: async (ctx) => {
    await clickTab('Overview')(ctx)
    await dragPanel(260, { release: false })(ctx)
  } },
  { name: 'rubber-band-release', run: releaseDrag },
  // 最后一个标签上往左拖：另一端的橡皮筋。
  { name: 'rubber-band-end-hold', run: async (ctx) => {
    await clickTab('Billing')(ctx)
    await dragPanel(-260, { release: false })(ctx)
  } },
  { name: 'rubber-band-end-release', run: releaseDrag },
  // 快速短拖（甩动）：速度超过阈值就换标签，速度来自真实时间，只记录。
  { name: 'flick-next', check: 'info', run: dragPanel(-60, { frames: 4, frameMs: 8, pause: false }) },
  { name: 'flick-back', check: 'info', run: dragPanel(60, { frames: 4, frameMs: 8, pause: false }) },
])
