import type { Locator } from 'playwright'
import type { Side, StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 面板最高的一页（Appearance，361px）加上容器 32px 的内边距共 425px，比默认的 400 高。
// upstreamCss：把 a11y-adjustments.json 里记录的 7 处对比度调整套到上游上（每节下面的小字、行的详情文字、Sign out 的红字、右箭头、关闭的开关、Back 的聚焦环、行的键盘聚焦环），比较只看这些有意改动以外的部分。
export const options = defineStepOptions({
  box: { height: 430 },
  upstreamCss: `
    html:not(.dark) .preview-surface p.text-zinc-400.leading-5 { color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface p.dark\\:text-zinc-500.leading-5 { color: oklch(70.5% 0.015 286.067) !important; }
    html:not(.dark) .preview-surface span.max-w-\\[45\\%\\].text-zinc-500 { color: oklch(44.2% 0.017 285.786) !important; }
    html:not(.dark) .preview-surface span.text-red-600 { color: oklch(50.5% 0.213 27.518) !important; }
    html:not(.dark) .preview-surface svg.lucide-chevron-right.text-zinc-400 { color: oklch(55.2% 0.016 285.938) !important; }
    html:not(.dark) .preview-surface span.w-9.bg-zinc-200 { background-color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface span.w-9.dark\\:bg-zinc-700 { background-color: oklch(55.2% 0.016 285.938) !important; }
    html:not(.dark) .preview-surface button.focus-visible\\:ring-zinc-400:focus-visible { --tw-ring-color: oklch(55.2% 0.016 285.938) !important; }
    html:not(.dark) .preview-surface button[data-row]:focus-visible { box-shadow: inset 0 0 0 2px oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface button[data-row]:focus-visible { box-shadow: inset 0 0 0 2px oklch(70.5% 0.015 286.067) !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态会累积（Settings → Account → … 每一页都进、出）。
// 页面推入、标题飞行、高度变化都是 motion 的弹簧：每个步骤末尾 settle（假时钟推进、结束动画、再等真实时间让 CSS 过渡走完）。
// 指针操作之后把鼠标停在面板外的空白处，键盘步骤先用定位器聚焦目标（不用 Tab）。

const row = (root: Locator, name: string | RegExp): Locator => root.getByRole('button', { name })
const back = (root: Locator, parent: string): Locator => root.getByRole('button', { name: parent, exact: true })
const choice = (root: Locator, name: string): Locator => root.getByRole('button', { name, exact: true })
const toggle = (root: Locator, name: string): Locator => root.getByRole('switch', { name })

// 每个 settle 之后记下 document.activeElement（标签、data-row、文字），最后一步比较两边的序列：焦点交接（推入后落在 Back、返回后回到打开的行）两边要一致。
const focused: Record<Side, string[]> = { upstream: [], ours: [] }

async function settle({ page, side }: StepContext, ms = 800): Promise<void> {
  await advanceClock(page, ms)
  await finishAnimations(page)
  await page.waitForTimeout(300)
  focused[side].push(await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    return !el || el === document.body ? 'body' : `${el.tagName}|${el.dataset.row ?? ''}|${el.textContent?.trim().slice(0, 24)}`
  }))
}

function checkFocus({ side }: StepContext): void {
  if (side === 'ours' && JSON.stringify(focused.ours) !== JSON.stringify(focused.upstream))
    throw new Error(`焦点序列不一致：上游 ${focused.upstream.join(' ; ')} / 我们 ${focused.ours.join(' ; ')}`)
}

// 指针停在演示左上角（面板外）的空白处：行不会被悬停，布局变化后也不会补发 pointerenter。
async function park({ page, root }: StepContext): Promise<void> {
  const box = await root.boundingBox()
  if (!box)
    throw new Error('找不到容器')
  await page.mouse.move(box.x + 20, box.y + 20)
}

function press(locate: (root: Locator) => Locator, wait = 800) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(locate(ctx.root))
    await park(ctx)
    await settle(ctx, wait)
  }
}

// 面板最顶上的那一页，按下的点在它左边 12px 的内边距里（不在任何按钮上）。
async function swipe(ctx: StepContext, dx: number): Promise<void> {
  const { page } = ctx
  const box = await ctx.root.locator('div.overflow-hidden.rounded-2xl').boundingBox()
  if (!box)
    throw new Error('找不到面板')
  const x = box.x + 8
  const y = box.y + 120
  await page.mouse.move(x, y)
  await page.mouse.down()
  const frames = 10
  for (let i = 1; i <= frames; i++) {
    await page.mouse.move(x + (dx * i) / frames, y)
    await advanceClock(page, 40)
  }
  // 松手前在原地停住，两边的释放速度都是 0。
  for (let i = 0; i < 14; i++) {
    await page.mouse.move(x + dx, y)
    await advanceClock(page, 40)
  }
  await page.mouse.up()
  await park(ctx)
  await settle(ctx)
}

function focusThenKey(locate: (root: Locator) => Locator, key: string) {
  return async (ctx: StepContext): Promise<void> => {
    await locate(ctx.root).focus()
    await ctx.key(key)
    await settle(ctx)
  }
}

export default defineSteps([
  { name: 'rest', run: async (ctx) => {
    focused[ctx.side] = []
    await settle(ctx, 200)
  } },
  // 悬停可点的行：底色变 zinc-100。
  { name: 'hover-row', run: async (ctx) => {
    await ctx.hover(row(ctx.root, /^Appearance/))
    await ctx.page.waitForTimeout(300)
  } },
  // 推入：新页从右边进来，被点的行的标签飞到顶栏变成标题（中途帧只记录）。
  { name: 'push-account-mid', run: async (ctx) => {
    await ctx.click(row(ctx.root, /^Account/))
    await park(ctx)
    await advanceClock(ctx.page, 120)
  }, check: 'info' },
  { name: 'account', run: async ctx => settle(ctx) },
  // 悬停危险的行（红字在 zinc-100 上）。
  { name: 'hover-sign-out', run: async (ctx) => {
    await ctx.hover(row(ctx.root, 'Sign out'))
    await ctx.page.waitForTimeout(300)
  } },
  // 第二层、第三层。
  { name: 'security', run: press(root => row(root, /^Password & security/)) },
  // 点 Back：旧页滑出，焦点交给打开这一页的那一行。
  { name: 'back-mid', run: async (ctx) => {
    await ctx.click(back(ctx.root, 'Account'))
    await park(ctx)
    await advanceClock(ctx.page, 150)
  }, check: 'info' },
  { name: 'back-to-account', run: async ctx => settle(ctx) },
  // 键盘：Escape 回到上一页。
  { name: 'escape-to-settings', run: focusThenKey(root => row(root, /^Password & security/), 'Escape') },
  // 选中的行：点一下，对勾换到被点的行；回到上一页后详情文字变了。
  { name: 'appearance', run: press(root => row(root, /^Appearance/)) },
  { name: 'pick-dark', run: press(root => choice(root, 'Dark'), 300) },
  { name: 'pick-compact', run: press(root => choice(root, 'Compact'), 300) },
  { name: 'back-to-settings', run: press(root => back(root, 'Settings')) },
  // 手势：拖得不够远会弹回，拖过宽度的 35% 就返回。
  { name: 'account-again', run: press(root => row(root, /^Account/)) },
  { name: 'swipe-short', run: async ctx => swipe(ctx, 100) },
  { name: 'swipe-pop', run: async ctx => swipe(ctx, 220) },
  // 开关：点一行就翻转它的状态，页面不动。
  { name: 'notifications', run: press(root => row(root, /^Notifications/)) },
  { name: 'toggle-mentions', run: press(root => toggle(root, 'Mentions'), 400) },
  { name: 'toggle-digest', run: press(root => toggle(root, 'Weekly digest'), 400) },
  // 开关行悬停：关闭的轨道在 zinc-100 上。
  { name: 'hover-toggle', run: async (ctx) => {
    await ctx.hover(toggle(ctx.root, 'Mentions'))
    await ctx.page.waitForTimeout(300)
  } },
  { name: 'quiet', run: press(root => row(root, /^Quiet hours/)) },
  { name: 'pick-weekends', run: press(root => choice(root, 'Weekends'), 300) },
  { name: 'back-to-notifications', run: press(root => back(root, 'Notifications')) },
  { name: 'back-to-settings-2', run: press(root => back(root, 'Settings')) },
  // 键盘进入：Enter 推入后焦点在 Back 上（有聚焦环）；Escape 返回后焦点回到被按的行。
  { name: 'billing-keyboard', run: focusThenKey(root => row(root, /^Billing/), 'Enter') },
  { name: 'billing-escape', run: async (ctx) => {
    await ctx.key('Escape')
    await settle(ctx)
    checkFocus(ctx)
  } },
])
