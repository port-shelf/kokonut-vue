import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示（h-[360px]）加上容器 32px 的内边距，比默认的 400 高。
// upstreamCss：把 a11y-adjustments.json 里记录的 2 处对比度调整套到上游上（没有任务时的提示文字、暗色下岛后面露出的那层的边框），比较只看这些有意改动以外的部分。
export const options = defineStepOptions({
  box: { height: 424 },
  upstreamCss: `
    html:not(.dark) .preview-surface p.text-zinc-400 { color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface p.dark\\:text-zinc-500 { color: oklch(70.5% 0.015 286.067) !important; }
    html.dark .preview-surface .ring-white\\/5 { --tw-ring-color: oklch(100% 0 0 / 70%) !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态会累积。
// 演示的进度是 速度 × (0.5 + Math.random())：第一个步骤把 Math.random 固定成 0.5，两边的进度就一样（页面加载时的随机序列两边消耗的个数不同）。
// 岛的形变是 motion 的弹簧和布局动画，数字滚动、进度环是 CSS 过渡：每个步骤末尾 settle。
// 完成的任务 4 秒后自己消失（鼠标悬停时暂停），时间都按假时钟算。

const demoButton = (root: Locator, name: string): Locator => root.getByRole('button', { name, exact: true })
const pill = (root: Locator): Locator => root.getByRole('button', { name: /show all$/ })
const list = (root: Locator): Locator => root.getByRole('list', { name: 'Tasks' })

async function settle({ page }: StepContext, ms = 600): Promise<void> {
  await advanceClock(page, ms)
  await finishAnimations(page)
  await page.waitForTimeout(300)
}

// 指针停在演示左上角的空白处：岛不会被悬停，也不会在布局变化后补发 pointerenter。
async function park({ page, root }: StepContext): Promise<void> {
  const box = await root.boundingBox()
  if (!box)
    throw new Error('找不到容器')
  await page.mouse.move(box.x + 40, box.y + 20)
}

function start(name: string, wait = 0) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(demoButton(ctx.root, name))
    await park(ctx)
    if (wait)
      await settle(ctx, wait)
  }
}

// 悬停岛把列表展开（已经展开就不动）。
async function openList(ctx: StepContext): Promise<void> {
  if (await list(ctx.root).count() === 0)
    await ctx.hover(pill(ctx.root))
}

// 列表里的按钮：先把列表展开，再点按钮，然后把指针移走（Undo、Retry 点完后岛还在，截图前让它收起）。
function clickInList(name: string) {
  return async (ctx: StepContext): Promise<void> => {
    await openList(ctx)
    await settle(ctx)
    await ctx.click(list(ctx.root).getByRole('button', { name, exact: true }))
    await park(ctx)
    await settle(ctx)
  }
}

export default defineSteps([
  { name: 'rest', run: async ({ page }) => {
    await page.evaluate(() => {
      Math.random = () => 0.5
    })
  } },
  // 上传：岛从下方淡入，进度环和百分比滚动。
  { name: 'upload-start', run: async (ctx) => {
    await ctx.click(demoButton(ctx.root, 'Upload photos'))
    await park(ctx)
  }, advance: 100, check: 'info' },
  { name: 'upload-running', advance: 900, run: async (ctx) => {
    await advanceClock(ctx.page, 600)
    await finishAnimations(ctx.page)
  } },
  // 悬停：岛展开成任务列表。
  { name: 'hover-open', run: async (ctx) => {
    await openList(ctx)
    await advanceClock(ctx.page, 150)
  }, check: 'info' },
  { name: 'list-single', run: settle },
  { name: 'leave', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
  } },
  // 每 180ms 一格、每格 4.5%：约 4.2 秒（含完成前的 250ms）才完成，这里停在 80% 多。
  { name: 'upload-progress', run: async ctx => settle(ctx, 700) },
  // 上传完成：图标变成对勾，百分比换成 View 按钮。
  { name: 'upload-done', run: async ctx => settle(ctx, 1900) },
  // 在列表里点 View：任务被移除，岛淡出。
  { name: 'view-clicked', run: clickInList('View') },
  { name: 'empty-again', run: async (ctx) => {
    await park(ctx)
    await settle(ctx, 1000)
  } },
  // 归档：一开始就是完成状态，带 Undo。
  // 上游的坑：在列表里点 View 把最后一个任务移除时，岛正在被悬停；岛卸载后 React 收不到 pointerleave，open 一直是 true，
  // 下一个任务一出现就是展开的列表（线上实测）。我们的 Vue 版在被移除的元素上仍会收到 pointerleave，所以是收起的。
  // 不照抄这个 bug：先悬停再移开岛，两边的 open 都回到 false，再截图。
  { name: 'archive', run: async (ctx) => {
    await ctx.click(demoButton(ctx.root, 'Archive thread'))
    await ctx.hover(ctx.root.locator('div.relative.overflow-hidden').first())
    await advanceClock(ctx.page, 100)
    // 真实等一会儿，让浏览器真的处理完悬停（挨着的两次鼠标移动会被合并，上游就收不到 pointerenter 和 pointerleave）。
    await ctx.page.waitForTimeout(200)
    await park(ctx)
    await settle(ctx, 300)
  } },
  { name: 'undo-clicked', run: clickInList('Undo') },
  { name: 'after-undo', run: async (ctx) => {
    await park(ctx)
    await settle(ctx, 500)
  } },
  // 同步日历（这是第三个任务，单数会失败）：叠在已有任务上方，后面的任务从上边露出一截。
  { name: 'sync-start', run: start('Sync calendar', 300) },
  // 每 180ms 一格、每格 6%：约 2 秒时到 62% 失败。
  { name: 'sync-running', run: async ctx => settle(ctx, 900) },
  { name: 'sync-error', run: async ctx => settle(ctx, 1200) },
  { name: 'error-list', run: async (ctx) => {
    await openList(ctx)
    await settle(ctx)
  } },
  { name: 'retry-clicked', run: clickInList('Retry') },
  { name: 'retry-leave', run: async (ctx) => {
    await park(ctx)
    await settle(ctx, 3500)
  } },
  // 再起两个任务，岛后面露出两层。
  { name: 'stack-three', run: async (ctx) => {
    await ctx.click(demoButton(ctx.root, 'Export report'))
    await advanceClock(ctx.page, 100)
    await ctx.click(demoButton(ctx.root, 'Upload photos'))
    await park(ctx)
    await settle(ctx, 900)
  } },
  { name: 'stack-list', run: async (ctx) => {
    await openList(ctx)
    await settle(ctx)
  } },
  { name: 'stack-leave', run: async (ctx) => {
    await park(ctx)
    await settle(ctx, 3600)
  } },
  // 所有任务完成后各自消失。
  { name: 'all-gone', run: async ctx => settle(ctx, 12_000) },
  // 键盘：聚焦岛后展开列表，焦点移到列表上；Esc 收起，焦点回到岛。
  { name: 'key-start', run: async (ctx) => {
    await demoButton(ctx.root, 'Export report').focus()
    await ctx.key('Enter')
    await settle(ctx, 800)
  } },
  { name: 'key-focus-pill', run: async (ctx) => {
    await pill(ctx.root).focus()
    await settle(ctx)
  } },
  { name: 'key-escape', run: async (ctx) => {
    await ctx.key('Escape')
    await settle(ctx)
  } },
  // 焦点在岛上时按 Enter：列表打开，但焦点没有转给列表（只有聚焦那一下才会转）。
  { name: 'key-enter', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx)
  } },
])
