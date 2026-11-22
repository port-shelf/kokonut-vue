import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

const ZINC_600 = 'oklch(44.2% 0.017 285.786)'

// upstreamCss：把 a11y-adjustments.json 里记录的 inline-alert 对比度调整套到上游上，比较只看这些有意改动以外的部分：
// 状态文字（亮色 zinc-500 → 600）、重试中失败原因的透明度（50 → 亮 85 / 暗 80）、五处聚焦环
// （关闭按钮、两种按钮、“Bring the alert back”：亮色 zinc-500；暗色 zinc-400，主按钮例外，它在暗色下是白色，用 zinc-500）。
export const options = defineStepOptions({
  upstreamCss: `
    html:not(.dark) .preview-surface span.text-\\[12px\\].text-zinc-500 { color: ${ZINC_600} !important; }
    html:not(.dark) .preview-surface span.font-mono.opacity-50 { opacity: 0.85 !important; }
    html.dark .preview-surface span.font-mono.opacity-50 { opacity: 0.8 !important; }
    html:not(.dark) .preview-surface .focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_500} !important; }
    html.dark .preview-surface .focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_400} !important; }
    html.dark .preview-surface button.bg-zinc-900.focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_500} !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态会累积。
// 演示：4 项检查（Build、Lint 通过，Unit tests、Type check 失败）；点 Retry 后失败的两项各 0.9 秒依次通过，
// 全部通过后出现 Deploy，部署 1.4 秒后变成 Deployed 并收起检查列表；关闭后出现 “Bring the alert back”，点它回到初始的失败态。
// 所有时间都按假时钟算；进出场、擦除、弹簧都是 motion 动画，静止步骤末尾 settle。

const button = (root: Locator, name: string | RegExp): Locator => root.getByRole('button', { name, exact: typeof name === 'string' })
const dismiss = (root: Locator): Locator => button(root, 'Dismiss')
const retryButton = (root: Locator): Locator => button(root, /^Retry \d+ failed$/)
const restore = (root: Locator): Locator => button(root, 'Bring the alert back')

async function settle({ page }: StepContext, ms = 500): Promise<void> {
  await advanceClock(page, ms)
  await finishAnimations(page)
}

// 指针停在演示卡片外的空白处（容器 32px 的内边距里）。
async function park({ page, root }: StepContext): Promise<void> {
  const box = await root.boundingBox()
  if (!box)
    throw new Error('找不到容器')
  await page.mouse.move(box.x + 10, box.y + 10)
}

function press(find: (root: Locator) => Locator, wait = 500) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(find(ctx.root))
    await park(ctx)
    await settle(ctx, wait)
  }
}

function hover(find: (root: Locator) => Locator) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.hover(find(ctx.root))
    await settle(ctx, 300)
  }
}

function focusKey(find: (root: Locator) => Locator) {
  return async (ctx: StepContext): Promise<void> => {
    await park(ctx)
    await ctx.key('Shift')
    await find(ctx.root).focus()
    await settle(ctx, 300)
  }
}

async function activeLabel({ page }: StepContext): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement
    return el === document.body ? 'BODY' : `${el?.tagName}:${el?.getAttribute('aria-label') ?? el?.textContent?.trim()}`
  })
}

async function expectActive(ctx: StepContext, expected: string): Promise<void> {
  const label = await activeLabel(ctx)
  if (label !== expected)
    throw new Error(`焦点应该在 ${expected}，实际 ${label}（${ctx.side}）`)
}

async function expectRole({ root, side }: StepContext, role: string): Promise<void> {
  const actual = await root.locator('[role="alert"], [role="status"]').first().getAttribute('role')
  if (actual !== role)
    throw new Error(`卡片的 role 应该是 ${role}，实际 ${actual}（${side}）`)
}

export default defineSteps([
  { name: 'rest' },
  // 悬停、按下时的底色（对比度要在这些底色上算）。
  { name: 'hover-dismiss', run: hover(dismiss) },
  { name: 'hover-hide', run: hover(r => button(r, 'Hide checks')) },
  { name: 'hover-retry', run: hover(retryButton) },
  // 按住不放：按下的底色；指针移到别处再松开，不会点击。
  { name: 'pressed-retry', run: async (ctx) => {
    await ctx.down(retryButton(ctx.root))
    await settle(ctx, 300)
    await park(ctx)
    await ctx.up()
    await settle(ctx, 300)
  } },
  // 收起、展开检查列表（aria-expanded 跟着变）。
  { name: 'hide-checks', run: press(r => button(r, 'Hide checks')) },
  { name: 'show-checks', run: press(r => button(r, 'Show checks')) },
  // Retry：卡片变 status，先走第一项（Unit tests）。绿色从左往右擦。
  { name: 'retry-start', run: async (ctx) => {
    await expectRole(ctx, 'alert')
    await ctx.click(retryButton(ctx.root))
    await park(ctx)
  }, advance: 120, check: 'info' },
  { name: 'retry-first-running', run: async (ctx) => {
    await settle(ctx, 300)
    await expectRole(ctx, 'status')
  } },
  // 0.9 秒时第一项通过（失败原因收起），第二项开始转。
  { name: 'retry-second-running', run: async ctx => settle(ctx, 600) },
  { name: 'retry-passed', run: async (ctx) => {
    await settle(ctx, 1200)
    await expectRole(ctx, 'status')
  } },
  { name: 'passed-hide', run: press(r => button(r, 'Hide checks')) },
  { name: 'passed-show', run: press(r => button(r, 'Show checks')) },
  { name: 'hover-deploy', run: hover(r => button(r, 'Deploy')) },
  // Deploy：底边的绿线在长（中途帧用 info，只推进假时钟，不结束动画）。
  { name: 'deploy-start', run: async (ctx) => {
    await ctx.click(button(ctx.root, 'Deploy'))
    await park(ctx)
  }, advance: 100, check: 'info' },
  { name: 'deploying-mid', run: async ctx => advanceClock(ctx.page, 600), check: 'info' },
  // 1.4 秒后：Deployed，检查列表和按钮收起，只剩关闭按钮。
  { name: 'deployed', run: async ctx => settle(ctx, 1000) },
  { name: 'dismiss-click', run: press(dismiss, 600) },
  { name: 'hover-restore', run: hover(restore) },
  // 回来：回到初始的失败态。
  { name: 'restore-click', run: press(restore, 700) },
  // 重试途中关掉：定时器不受影响，后台走完（上游不清理，关闭时也不清）。再回来，重置回失败态。
  { name: 'retry-then-dismiss', run: async (ctx) => {
    await ctx.click(retryButton(ctx.root))
    await advanceClock(ctx.page, 100)
    await ctx.click(dismiss(ctx.root))
    await park(ctx)
    await settle(ctx, 2800)
  } },
  { name: 'restore-after-background', run: press(restore, 700) },
  // 重试途中关掉再回来：重置会清掉定时器，之后一直停在失败态。
  { name: 'restore-mid-retry', run: async (ctx) => {
    await ctx.click(retryButton(ctx.root))
    await advanceClock(ctx.page, 200)
    await ctx.click(dismiss(ctx.root))
    await park(ctx)
    await settle(ctx, 150)
    await ctx.click(restore(ctx.root))
    await park(ctx)
    await settle(ctx, 2500)
    await expectRole(ctx, 'alert')
  } },
  // 键盘：先按一下 Shift 进入键盘模式，聚焦环才显示；用定位器聚焦，不用 Tab。
  { name: 'kbd-focus-dismiss', run: async (ctx) => {
    await focusKey(dismiss)(ctx)
    await expectActive(ctx, 'BUTTON:Dismiss')
  } },
  { name: 'kbd-focus-retry', run: async (ctx) => {
    await focusKey(retryButton)(ctx)
    await expectActive(ctx, 'BUTTON:Retry 2 failed')
  } },
  { name: 'kbd-focus-hide', run: async (ctx) => {
    await focusKey(r => button(r, 'Hide checks'))(ctx)
    await expectActive(ctx, 'BUTTON:Hide checks')
  } },
  // 空格收起：按钮还在，焦点不丢，名字变成 Show checks。
  { name: 'kbd-space-hide', run: async (ctx) => {
    await ctx.key('Space')
    await settle(ctx, 500)
    await expectActive(ctx, 'BUTTON:Show checks')
  } },
  { name: 'kbd-enter-show', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx, 500)
    await expectActive(ctx, 'BUTTON:Hide checks')
  } },
  // Enter 触发 Retry：Retry 按钮随即被移除，焦点掉到 body（两边一致）。
  { name: 'kbd-enter-retry', run: async (ctx) => {
    await retryButton(ctx.root).focus()
    await ctx.key('Enter')
    await settle(ctx, 3000)
    await expectActive(ctx, 'BODY')
    await expectRole(ctx, 'status')
  } },
  { name: 'kbd-focus-deploy', run: async (ctx) => {
    await focusKey(r => button(r, 'Deploy'))(ctx)
    await expectActive(ctx, 'BUTTON:Deploy')
  } },
  { name: 'kbd-enter-deploy', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx, 2200)
    await expectActive(ctx, 'BODY')
  } },
  // 关闭按钮上按 Enter：卡片离场，焦点掉到 body。
  { name: 'kbd-dismiss-enter', run: async (ctx) => {
    await focusKey(dismiss)(ctx)
    await ctx.key('Enter')
    await settle(ctx, 600)
    await expectActive(ctx, 'BODY')
  } },
  { name: 'kbd-focus-restore', run: async (ctx) => {
    await focusKey(restore)(ctx)
    await expectActive(ctx, 'BUTTON:Bring the alert back')
  } },
  { name: 'kbd-enter-restore', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx, 700)
    await expectActive(ctx, 'BODY')
    await expectRole(ctx, 'alert')
  } },
])
