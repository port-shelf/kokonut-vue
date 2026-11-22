import type { Locator, Page } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// upstreamCss：把 a11y-adjustments.json 里记录的 7 处对比度调整套到上游上，比较只看这些有意改动以外的部分。
// 1 套餐名；2 条目右侧的快捷键提示；3 账号页的邮箱；4 状态单选获得焦点时的标签；5 第三种头像的首字母；6、7 Sign out 的 Hold 提示（主层和填充层）。
// 颜色抄 Tailwind 调色板：zinc-400 oklch(70.5% 0.015 286.067)，zinc-500 oklch(55.2% 0.016 285.938)，zinc-600 oklch(44.2% 0.017 285.786)。
export const options = defineStepOptions({
  box: { height: 460 },
  upstreamCss: `
    html:not(.dark) .preview-surface .shrink-0.pt-0\\.5.text-zinc-400 { color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface .shrink-0.pt-0\\.5.dark\\:text-zinc-500 { color: oklch(70.5% 0.015 286.067) !important; }
    html:not(.dark) .preview-surface [role="menuitem"] > span.text-xs.text-zinc-400 { color: oklch(44.2% 0.017 285.786) !important; }
    html.dark .preview-surface [role="menuitem"] > span.text-xs.dark\\:text-zinc-500 { color: oklch(70.5% 0.015 286.067) !important; }
    html:not(.dark) .preview-surface [role="menuitemradio"] span.truncate.text-xs.text-zinc-500 { color: oklch(44.2% 0.017 285.786) !important; }
    html:not(.dark) .preview-surface [role="menuitemradio"][data-row="status"]:focus:not([aria-checked="true"]) { color: oklch(44.2% 0.017 285.786) !important; }
    html:not(.dark) .preview-surface span.bg-zinc-100.text-zinc-500.ring-inset { color: oklch(44.2% 0.017 285.786) !important; }
    html:not(.dark) .preview-surface [data-row="sign-out"] > span.text-xs.opacity-60 { opacity: 0.8 !important; }
    html.dark .preview-surface [data-row="sign-out"] > span[aria-hidden="true"] > span.text-xs.opacity-60 { opacity: 0.7 !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态会累积（账号、状态、主题的选择都留着）。
// 展开、收起、翻页、高亮滑块都是 motion 动画：每个步骤末尾 settle。
// 菜单是绝对定位的，指针停在演示左边的空白处（x < 192，在菜单外面），避免悬停改变焦点。

const trigger = (root: Locator): Locator => root.locator('button[aria-haspopup="menu"]').first()
const item = (root: Locator, name: string | RegExp): Locator => root.getByRole('menuitem', { name, exact: typeof name === 'string' })
const radio = (root: Locator, name: string | RegExp): Locator => root.getByRole('menuitemradio', { name, exact: typeof name === 'string' })
const signOut = (root: Locator): Locator => item(root, /^Sign out/)

async function settle({ page }: StepContext, ms = 600): Promise<void> {
  await advanceClock(page, ms)
  await finishAnimations(page)
  await page.waitForTimeout(400)
}

async function park({ page, root }: StepContext): Promise<void> {
  const box = await root.boundingBox()
  if (!box)
    throw new Error('找不到容器')
  await page.mouse.move(box.x + 40, box.y + box.height - 40)
}

// 两边的 document.activeElement 都要等于期望（用可访问名称或文字描述），否则报错。
async function expectFocus(page: Page, expected: RegExp): Promise<void> {
  const described = await page.evaluate(() => {
    const el = document.activeElement
    if (!el || el === document.body)
      return 'body'
    return `${el.getAttribute('aria-label') ?? (el.textContent ?? '').replace(/\s+/g, ' ').trim()}|${el.getAttribute('role') ?? el.tagName.toLowerCase()}`
  })
  if (!expected.test(described))
    throw new Error(`焦点在 “${described}”，期望 ${expected}`)
}

function clickOn(locate: (root: Locator) => Locator) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(locate(ctx.root))
    await park(ctx)
    await settle(ctx)
  }
}

// 先聚焦某个元素再按一串键；指针操作后焦点留在 body。
function keysOn(locate: (root: Locator) => Locator, list: string[], expected: RegExp) {
  return async (ctx: StepContext): Promise<void> => {
    await locate(ctx.root).focus()
    for (const key of list) {
      await ctx.key(key)
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx, 700)
    await expectFocus(ctx.page, expected)
  }
}

function keys(list: string[], expected: RegExp) {
  return async (ctx: StepContext): Promise<void> => {
    for (const key of list) {
      await ctx.key(key)
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx, 700)
    await expectFocus(ctx.page, expected)
  }
}

export default defineSteps([
  // 静止：收起的账号卡。
  { name: 'rest', run: async ({ page }) => advanceClock(page, 100) },
  { name: 'hover-trigger', run: async (ctx) => {
    await ctx.hover(trigger(ctx.root))
    await settle(ctx)
  } },
  // 指针点开：从卡片的矩形弹开，头像、名字、邮箱飞到页眉。
  { name: 'open-click', run: clickOn(trigger) },
  // 悬停条目就是聚焦它。
  { name: 'hover-item', run: async (ctx) => {
    await ctx.hover(item(ctx.root, 'Profile'))
    await settle(ctx)
  } },
  { name: 'status-away', run: async (ctx) => {
    await ctx.click(radio(ctx.root, 'Away'))
    await settle(ctx)
  } },
  { name: 'theme-dark', run: async (ctx) => {
    await ctx.click(radio(ctx.root, 'Dark'))
    await settle(ctx)
  } },
  // 进入账号页：整体向左平移，高度弹到新页。
  { name: 'accounts-page', run: async (ctx) => {
    await ctx.click(item(ctx.root, 'Switch account'))
    await park(ctx)
    await settle(ctx)
  } },
  // 选另一个账号：回到主页，页眉换人。
  { name: 'pick-account', run: async (ctx) => {
    await ctx.click(radio(ctx.root, /^Fieldwork Studio/))
    await park(ctx)
    await settle(ctx)
  } },
  // 提前松手：按住 Sign out 不到一半就松开，出现 “Keep holding”。
  { name: 'hold-cancel', run: async (ctx) => {
    await ctx.down(signOut(ctx.root))
    await advanceClock(ctx.page, 300)
    await ctx.up()
    await park(ctx)
    await settle(ctx, 300)
  } },
  // 点外面收起（指针的收起动画）。
  { name: 'outside-close', run: async (ctx) => {
    const box = await ctx.root.boundingBox()
    if (!box)
      throw new Error('找不到容器')
    await ctx.page.mouse.move(box.x + 40, box.y + box.height - 40)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
    await settle(ctx)
  } },
  // 键盘：焦点在卡片上按向下键打开（不动画），焦点进入第一项。
  { name: 'key-open', run: keysOn(trigger, ['ArrowDown'], /^Online\|menuitemradio/) },
  // 上下键按行移动：状态 → 主题 → 条目…
  { name: 'key-down', run: keys(['ArrowDown', 'ArrowDown', 'ArrowDown'], /^Settings.*\|menuitem$/) },
  { name: 'key-end-home', run: keys(['End', 'Home'], /^Online\|menuitemradio/) },
  // 单选在一行里用左右键移动。
  { name: 'key-radio-right', run: keys(['ArrowRight'], /^Away\|menuitemradio/) },
  { name: 'key-radio-pick', run: keys(['ArrowRight', 'Enter'], /^Do not disturb\|menuitemradio/) },
  // 到 Switch account，右键进入账号页，焦点落在已选中的账号上。
  { name: 'key-switch-open', run: keys(['End', 'ArrowUp', 'ArrowRight'], /^FSFieldwork Studio.*\|menuitemradio$/) },
  { name: 'key-accounts-down', run: keys(['ArrowDown'], /^NSNight Shift.*\|menuitemradio$/) },
  // Backspace 或左键回到主页，焦点回到 Switch account。
  { name: 'key-accounts-back', run: keys(['Backspace'], /Switch account\|menuitem$/) },
  // Escape 立即关闭，焦点回到卡片。
  { name: 'key-escape', run: keys(['Escape'], /^FSFieldwork Studio.*\|button$/) },
  // 向上键从最后一项（Sign out）开始。
  { name: 'key-open-up', run: keysOn(trigger, ['ArrowUp'], /^Sign out/) },
  // 键盘按住 Sign out：Enter 按下不松，填满后退出并关闭，焦点回到卡片。
  { name: 'key-hold-signout', run: async (ctx) => {
    await ctx.page.keyboard.down('Enter')
    await advanceClock(ctx.page, 1400)
    await ctx.page.keyboard.up('Enter')
    await settle(ctx, 700)
    await expectFocus(ctx.page, /^FSFieldwork Studio.*\|button$/)
  } },
  // 再用指针打开，按住 Sign out 到时间：填满，菜单收起。
  { name: 'reopen', run: clickOn(trigger) },
  { name: 'pointer-hold-signout', run: async (ctx) => {
    await ctx.down(signOut(ctx.root))
    await advanceClock(ctx.page, 1400)
    await ctx.up()
    await park(ctx)
    await settle(ctx, 700)
  } },
])
