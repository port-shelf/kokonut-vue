import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示是 defaultOpen 的：一加载就是打开的面板（在触发条上方，mt-96 把它压在盒子下半部）。
// 没有定时器，不需要 syncStart。面板在 720 宽的容器里，不传送，所以鼠标可以点菜单项。
// 流程：打开态（悬停、聚焦、方向键选模型、点选、效果滑轨的键盘 / 点击 / 拖动）→ Escape 收起 → 收起态 →
// 点击和键盘打开 → 点击面板外收起 → 焦点在页面上时 Escape。

const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const color = (selector: string, value: string): string => `${selector} { color: ${value} !important; }`

export const options = defineStepOptions({
  // 面板约 320px 高，mt-96（384px）之下是 44px 的触发条：整个演示从 y≈95 到 y≈500。
  box: { height: 520 },
  // upstreamCss：registry/a11y-adjustments.json 里 ai-model-selector 的每一处改动，用同样的颜色套到上游上。
  upstreamCss: [
    // 亮色：触发条里的效果名、菜单项说明、滑轨上没选中的标签 zinc-500 → 600；“← → to adjust” zinc-400 → 500，暗色 zinc-500 → 400
    color(`${L} button[aria-controls] span.text-zinc-500`, ZINC_600),
    color(`${L} button[role="radio"] span.truncate`, ZINC_600),
    color(`${L} [role="slider"] span.text-zinc-500`, ZINC_600),
    color(`${L} p.text-zinc-400`, ZINC_500),
    color(`${D} p.dark\\:text-zinc-500`, ZINC_400),
    // 聚焦环（触发条、滑轨）zinc-400/50 → 亮色 zinc-500、暗色 zinc-400；菜单项原来只有聚焦底色，加 2px 环
    `${L} .focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_500} !important; }`,
    `${D} .focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_400} !important; }`,
    `${L} button[role="radio"]:focus-visible { box-shadow: 0 0 0 2px ${ZINC_500} !important; }`,
    `${D} button[role="radio"]:focus-visible { box-shadow: 0 0 0 2px ${ZINC_400} !important; }`,
  ].join('\n'),
})

const trigger = (ctx: StepContext) => ctx.root.locator('button[aria-controls]')
// 按可见文字找：GPT 的标记是首字母 “G”，会进可访问名称，按名字前缀找不到它。
const option = (ctx: StepContext, name: string) => ctx.root.locator('button[role="radio"]', { hasText: name })
const track = (ctx: StepContext) => ctx.root.getByRole('slider')
const panelCount = (ctx: StepContext) => ctx.root.getByRole('radiogroup').count()

// motion 的 JS 动画（缩放、透明度、blur、对勾的 pathLength）要推进假时钟；CSS 过渡（滑块的 translate、颜色）由 finishAnimations 结束。
async function settle(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 600)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(300)
  await advanceClock(ctx.page, 200)
}

async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

// 悬停步骤先让上一步聚焦的元素失焦，免得残留的聚焦环让步骤名说谎。
async function hoverSettled(ctx: StepContext, target: ReturnType<typeof trigger>): Promise<void> {
  await ctx.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await ctx.hover(target)
  await settle(ctx)
}

// 聚焦后按一下 Shift，focus-visible 才会出现。
async function focusVisible(ctx: StepContext, target: ReturnType<typeof trigger>): Promise<void> {
  await park(ctx)
  await target.focus()
  await ctx.key('Shift')
  await settle(ctx)
}

async function active(ctx: StepContext): Promise<string> {
  return ctx.page.evaluate(() => {
    const el = document.activeElement
    if (!el)
      return 'null'
    const role = el.getAttribute('role')
    if (role === 'radio')
      return `radio:${el.querySelector('span.block')?.textContent?.trim()}`
    if (role === 'slider')
      return 'slider'
    return el.getAttribute('aria-label') ?? el.tagName
  })
}

async function expectActive(ctx: StepContext, expected: string): Promise<void> {
  const value = await active(ctx)
  if (value !== expected)
    throw new Error(`焦点应该在 ${expected}，实际 ${value}（${ctx.side}）`)
}

async function expectOpen(ctx: StepContext, expected: boolean): Promise<void> {
  const value = await trigger(ctx).getAttribute('aria-expanded')
  const panels = await panelCount(ctx)
  if (value !== String(expected) || (panels > 0) !== expected)
    throw new Error(`面板应该${expected ? '打开' : '收起'}：aria-expanded=${value}，面板数 ${panels}（${ctx.side}）`)
}

async function expectChecked(ctx: StepContext, name: string): Promise<void> {
  const value = await option(ctx, name).getAttribute('aria-checked')
  if (value !== 'true')
    throw new Error(`${name} 应该被选中，实际 aria-checked=${value}（${ctx.side}）`)
}

async function expectEffort(ctx: StepContext, label: string): Promise<void> {
  const value = await track(ctx).getAttribute('aria-valuetext')
  if (value !== label)
    throw new Error(`效果应该是 ${label}，实际 ${value}（${ctx.side}）`)
}

// 点击面板外：容器右上角（面板和触发条都不在那里，也不是链接）。
async function clickOutside(ctx: StepContext): Promise<void> {
  const box = await ctx.root.boundingBox()
  if (!box)
    throw new Error(`找不到演示容器（${ctx.side}）`)
  await ctx.page.mouse.click(box.x + box.width - 12, box.y + 12)
}

export default defineSteps([
  // 打开态：Claude Opus 5.5 被选中（对勾），效果 High，提示在滑轨下面。
  { name: 'rest', run: async (ctx) => {
    await ctx.root.getByRole('radio').first().waitFor()
    await settle(ctx)
    await expectOpen(ctx, true)
    await expectChecked(ctx, 'Claude Opus')
  } },

  { name: 'hover-trigger', run: async (ctx) => {
    await hoverSettled(ctx, trigger(ctx))
  } },
  { name: 'focus-trigger', run: async (ctx) => {
    await focusVisible(ctx, trigger(ctx))
    await expectActive(ctx, 'Model: Claude Opus 5.5, High effort. Change')
  } },
  { name: 'hover-option', run: async (ctx) => {
    await hoverSettled(ctx, option(ctx, 'Claude Sonnet'))
  } },
  // 选中的那项是面板里唯一的 Tab 停靠点（tabindex 0）：聚焦它，键盘聚焦的底色。
  { name: 'focus-option', run: async (ctx) => {
    await focusVisible(ctx, option(ctx, 'Claude Opus'))
    await expectActive(ctx, 'radio:Claude Opus 5.5')
  } },
  { name: 'hover-track', run: async (ctx) => {
    await hoverSettled(ctx, track(ctx))
  } },
  { name: 'focus-track', run: async (ctx) => {
    await focusVisible(ctx, track(ctx))
    await expectActive(ctx, 'slider')
  } },

  // 方向键在模型之间移动并选中（像单选组）：焦点跟着走，效果沿用同一档或按比例换算。
  { name: 'key-down-sonnet', run: async (ctx) => {
    await focusVisible(ctx, option(ctx, 'Claude Opus'))
    await ctx.key('ArrowDown')
    await settle(ctx)
    await expectActive(ctx, 'radio:Claude Sonnet 5.5')
    await expectChecked(ctx, 'Claude Sonnet')
    await expectEffort(ctx, 'High')
  } },
  // Haiku 没有 High：按轨道上的相对高度落在 Medium。
  { name: 'key-down-haiku', run: async (ctx) => {
    await ctx.key('ArrowDown')
    await settle(ctx)
    await expectActive(ctx, 'radio:Claude Haiku 5.5')
    await expectChecked(ctx, 'Claude Haiku')
    await expectEffort(ctx, 'Medium')
  } },
  { name: 'key-down-gpt', run: async (ctx) => {
    await ctx.key('ArrowDown')
    await settle(ctx)
    await expectActive(ctx, 'radio:GPT-5.6')
    await expectChecked(ctx, 'GPT-5.6')
    await expectEffort(ctx, 'Medium')
  } },
  // 最后一项再往下：绕回第一项。
  { name: 'key-down-wrap', run: async (ctx) => {
    await ctx.key('ArrowDown')
    await settle(ctx)
    await expectActive(ctx, 'radio:Claude Opus 5.5')
    await expectChecked(ctx, 'Claude Opus')
    await expectEffort(ctx, 'Medium')
  } },
  // 第一项再往上：绕到最后一项。
  { name: 'key-up-wrap', run: async (ctx) => {
    await ctx.key('ArrowUp')
    await settle(ctx)
    await expectActive(ctx, 'radio:GPT-5.6')
    await expectChecked(ctx, 'GPT-5.6')
  } },
  // 鼠标点选 Haiku：效果 Medium 不变；点击聚焦的按钮没有 focus-visible 环。
  { name: 'click-haiku', run: async (ctx) => {
    await ctx.click(option(ctx, 'Claude Haiku'))
    await park(ctx)
    await settle(ctx)
    await expectChecked(ctx, 'Claude Haiku')
    await expectEffort(ctx, 'Medium')
  } },

  // 效果滑轨：键盘（ArrowLeft 往低、End 到最高）、点击一格、拖动滑块。
  { name: 'track-key-left', run: async (ctx) => {
    await track(ctx).focus()
    await ctx.key('Shift')
    await ctx.key('ArrowLeft')
    await settle(ctx)
    await expectActive(ctx, 'slider')
    await expectEffort(ctx, 'Low')
  } },
  { name: 'track-key-right', run: async (ctx) => {
    await ctx.key('ArrowRight')
    await ctx.key('ArrowRight')
    await settle(ctx)
    await expectEffort(ctx, 'Medium')
  } },
  // 换到 Opus（四档），滑块变窄：点最右一格选 Max。
  { name: 'click-opus', run: async (ctx) => {
    await ctx.click(option(ctx, 'Claude Opus'))
    await park(ctx)
    await settle(ctx)
    await expectChecked(ctx, 'Claude Opus')
    await expectEffort(ctx, 'Medium')
  } },
  { name: 'track-click-max', run: async (ctx) => {
    const box = await track(ctx).boundingBox()
    if (!box)
      throw new Error(`找不到滑轨（${ctx.side}）`)
    await ctx.page.mouse.click(box.x + box.width - 20, box.y + box.height / 2)
    await park(ctx)
    await settle(ctx)
    await expectEffort(ctx, 'Max')
  } },
  { name: 'track-home', run: async (ctx) => {
    await track(ctx).focus()
    await ctx.key('Shift')
    await ctx.key('Home')
    await settle(ctx)
    await expectEffort(ctx, 'Low')
  } },
  // 拖动：从 Low 的滑块中心往右拖到第三格（High）；松手前在原地多发几次 pointermove。
  { name: 'track-drag-mid', run: async (ctx) => {
    const box = await track(ctx).boundingBox()
    if (!box)
      throw new Error(`找不到滑轨（${ctx.side}）`)
    const startX = box.x + 40
    const y = box.y + box.height / 2
    await ctx.page.mouse.move(startX, y)
    await ctx.page.mouse.down()
    await ctx.page.mouse.move(startX + 80, y, { steps: 4 })
    await advanceClock(ctx.page, 60)
  }, check: 'info' },
  { name: 'track-drag-high', run: async (ctx) => {
    const box = await track(ctx).boundingBox()
    if (!box)
      throw new Error(`找不到滑轨（${ctx.side}）`)
    const y = box.y + box.height / 2
    await ctx.page.mouse.move(box.x + box.width * 0.62, y, { steps: 4 })
    for (let i = 0; i < 12; i++) {
      await ctx.page.mouse.move(box.x + box.width * 0.62, y)
      await advanceClock(ctx.page, 20)
    }
    await ctx.page.mouse.up()
    await park(ctx)
    await settle(ctx)
    await expectEffort(ctx, 'High')
  } },

  // Escape：焦点在面板里，收起并把焦点还给触发条。收起态显示新的选择（Claude Opus 5.5，High）。
  { name: 'escape-close', run: async (ctx) => {
    await option(ctx, 'Claude Opus').focus()
    await ctx.key('Shift')
    await ctx.key('Escape')
    await settle(ctx)
    await expectOpen(ctx, false)
    await expectActive(ctx, 'Model: Claude Opus 5.5, High effort. Change')
  } },
  { name: 'closed-hover-trigger', run: async (ctx) => {
    await hoverSettled(ctx, trigger(ctx))
  } },
  { name: 'closed-focus-trigger', run: async (ctx) => {
    await focusVisible(ctx, trigger(ctx))
    await expectActive(ctx, 'Model: Claude Opus 5.5, High effort. Change')
  } },

  // 点触发条打开：缩放、淡入（info），落定后面板在上方，选中项是 Opus，效果 High。
  { name: 'click-open-mid', run: async (ctx) => {
    await ctx.click(trigger(ctx))
    await advanceClock(ctx.page, 60)
  }, check: 'info' },
  { name: 'click-open', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
    await expectOpen(ctx, true)
    await expectChecked(ctx, 'Claude Opus')
    await expectEffort(ctx, 'High')
  } },
  // 再点触发条：收起。
  { name: 'click-close', run: async (ctx) => {
    await ctx.click(trigger(ctx))
    await park(ctx)
    await settle(ctx)
    await expectOpen(ctx, false)
  } },

  // 键盘打开：触发条聚焦，Enter；焦点留在触发条上，面板在 DOM 里排在它后面。
  { name: 'key-open', run: async (ctx) => {
    await trigger(ctx).focus()
    await ctx.key('Shift')
    await ctx.key('Enter')
    await settle(ctx)
    await expectOpen(ctx, true)
    await expectActive(ctx, 'Model: Claude Opus 5.5, High effort. Change')
  } },
  // Tab：从触发条进入面板，落在选中的那一项。
  { name: 'key-tab-into-panel', run: async (ctx) => {
    await ctx.key('Tab')
    await settle(ctx)
    await expectActive(ctx, 'radio:Claude Opus 5.5')
  } },
  // 键盘选一项：ArrowUp 从 Opus 绕到 GPT（有四档，High 在，效果保持 High），再 Escape 收起、焦点回触发条，触发条显示 GPT-5.6。
  { name: 'key-select-gpt', run: async (ctx) => {
    await ctx.key('ArrowUp')
    await settle(ctx)
    await expectActive(ctx, 'radio:GPT-5.6')
    await expectEffort(ctx, 'High')
  } },
  { name: 'key-escape', run: async (ctx) => {
    await ctx.key('Escape')
    await settle(ctx)
    await expectOpen(ctx, false)
    await expectActive(ctx, 'Model: GPT-5.6, High effort. Change')
  } },

  // 点击面板外：收起，焦点在页面上（点的不是可聚焦元素）。
  { name: 'reopen', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx)
    await expectOpen(ctx, true)
  } },
  { name: 'outside-click', run: async (ctx) => {
    await clickOutside(ctx)
    await settle(ctx)
    await expectOpen(ctx, false)
    await expectActive(ctx, 'BODY')
  } },

  // 焦点不在面板里时 Escape 只收起，不抢焦点：先打开，再让焦点回到页面上。
  { name: 'escape-from-page', run: async (ctx) => {
    await ctx.click(trigger(ctx))
    await park(ctx)
    await settle(ctx)
    await ctx.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await ctx.key('Escape')
    await settle(ctx)
    await expectOpen(ctx, false)
    await expectActive(ctx, 'BODY')
  } },
])
