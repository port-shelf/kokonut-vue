import type { Locator, Page } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示（min-h-[500px]）加上容器 32px 的内边距，至少 564 高才装得下，更矮会把顶部的搜索条挤出容器。
// upstreamCss：把 a11y-adjustments.json 里记录的 2 处对比度调整套到上游上，比较只看这些有意改动以外的部分。
// 1 输入框的占位文字（zinc-500 / 暗色 zinc-400）；2 行首的父级前缀 “Change theme ›”（zinc-600 / 暗色 zinc-400）。
// 颜色抄 Tailwind 调色板：zinc-400 oklch(70.5% 0.015 286.067)，zinc-500 oklch(55.2% 0.016 285.938)，zinc-600 oklch(44.2% 0.017 285.786)。
export const options = defineStepOptions({
  box: { height: 564 },
  upstreamCss: `
    html:not(.dark) .preview-surface input[role="combobox"]::placeholder { color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface input[role="combobox"]::placeholder { color: oklch(70.5% 0.015 286.067) !important; }
    html:not(.dark) .preview-surface [role="option"] > span.min-w-0 > span.text-zinc-400 { color: oklch(44.2% 0.017 285.786) !important; }
    html.dark .preview-surface [role="option"] > span.min-w-0 > span.dark\\:text-zinc-500 { color: oklch(70.5% 0.015 286.067) !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态会累积（最近使用、页面栈、查询词都留着）。
// 展开高度、翻页滑动都是 motion / Web Animations：每个步骤末尾 settle。
// 打开后列表会在指针下面出现，Chrome 会补发 pointermove 改高亮：指针操作后把鼠标挪到演示左下角的空白处（只移动，不点击，点击会让输入框失焦而关闭）。

const input = (root: Locator): Locator => root.getByRole('combobox')
const option = (root: Locator, name: string | RegExp): Locator => root.getByRole('option', { name })
// “Recent” 里的 “Change theme › Dark” 名字也以 Change theme 开头；只有会打开子页的那一行带 “opens a page”。
const pageRow = (root: Locator, label: string): Locator => root.locator('[role="option"]').filter({ hasText: label }).filter({ hasText: 'opens a page' })

async function settle({ page }: StepContext, ms = 600): Promise<void> {
  await advanceClock(page, ms)
  await finishAnimations(page)
  await page.waitForTimeout(400)
}

async function park({ page, root }: StepContext): Promise<void> {
  const box = await root.boundingBox()
  if (!box)
    throw new Error('找不到容器')
  await page.mouse.move(box.x + 20, box.y + box.height - 20)
}

// 两边的 document.activeElement 都要是输入框。
async function expectInput(page: Page): Promise<void> {
  const described = await page.evaluate(() => {
    const el = document.activeElement
    return el?.getAttribute('role') ?? el?.tagName.toLowerCase() ?? 'none'
  })
  if (described !== 'combobox')
    throw new Error(`焦点在 “${described}”，期望输入框`)
}

// 聚焦输入框（定位器，不用 Tab；指针操作后焦点可能在 body）。
async function focusInput(ctx: StepContext): Promise<void> {
  await input(ctx.root).focus()
}

function typeText(text: string) {
  return async (ctx: StepContext): Promise<void> => {
    await focusInput(ctx)
    await ctx.type(text, 80)
    await settle(ctx)
    await expectInput(ctx.page)
  }
}

function keys(list: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    await focusInput(ctx)
    for (const key of list) {
      await ctx.key(key)
      await advanceClock(ctx.page, 100)
    }
    await settle(ctx)
    await expectInput(ctx.page)
  }
}

// 把输入框里的字全选再替换。
function replaceText(text: string) {
  return async (ctx: StepContext): Promise<void> => {
    await focusInput(ctx)
    await ctx.key('ControlOrMeta+a')
    await ctx.type(text, 80)
    await settle(ctx)
    await expectInput(ctx.page)
  }
}

export default defineSteps([
  // 静止：收起的搜索条，右侧 ⌘ K 提示。
  { name: 'rest', run: async ({ page }) => advanceClock(page, 100) },
  // 指针点开：淡入，列表分 Recent / Actions / Links。
  { name: 'open-click', run: async (ctx) => {
    await ctx.click(input(ctx.root))
    await park(ctx)
    await settle(ctx)
    await expectInput(ctx.page)
  } },
  // 悬停一行就是高亮它。
  { name: 'hover-row', run: async (ctx) => {
    const row = option(ctx.root, /^Documentation/)
    await row.scrollIntoViewIfNeeded()
    await ctx.hover(row)
    await settle(ctx)
    await expectInput(ctx.page)
    await park(ctx)
  } },
  // 输入过滤：命中的字加粗，按得分排序。
  { name: 'type-filter', run: typeText('mo') },
  // 关键词也能命中（不加粗）：文件夹的子项带 “Move to… ›” 前缀。
  { name: 'type-nested', run: replaceText('arch') },
  // 没有结果的空状态。
  { name: 'type-empty', run: replaceText('zzz') },
  // Escape 关闭并清空查询。
  { name: 'escape-close', run: keys(['Escape']) },
  // 键盘：向下键打开（不淡入），再移动高亮。
  { name: 'key-open', run: keys(['ArrowDown']) },
  { name: 'key-down', run: keys(['ArrowDown', 'ArrowDown', 'ArrowDown']) },
  { name: 'key-end-home', run: keys(['End', 'Home']) },
  { name: 'key-up-wrap', run: keys(['ArrowUp']) },
  // 搜索 move，回车进入子页：前面出现返回标签，占位文字换成子页的。
  { name: 'key-enter-page', run: async (ctx) => {
    await focusInput(ctx)
    await ctx.type('move', 80)
    await advanceClock(ctx.page, 100)
    await ctx.key('Enter')
    await settle(ctx)
    await expectInput(ctx.page)
  } },
  // 在子页里搜索。
  { name: 'page-search', run: typeText('arch') },
  // Backspace 先删字，空了再退回上一页，高亮回到打开子页的那一行。
  { name: 'page-backspace', run: keys(['Backspace', 'Backspace', 'Backspace', 'Backspace', 'Backspace']) },
  // 指针点开子页：列表滑入，高度弹到新页。
  { name: 'pointer-page', run: async (ctx) => {
    // 列表最多 288px 高，行可能在滚动区外；ctx.click 按量到的位置点，先滚进来，否则会点到别的行。
    const row = pageRow(ctx.root, 'Change theme')
    await row.scrollIntoViewIfNeeded()
    await ctx.click(row)
    await park(ctx)
    await settle(ctx)
    await expectInput(ctx.page)
  } },
  // 点返回标签退回。
  { name: 'pointer-back', run: async (ctx) => {
    await ctx.click(ctx.root.getByRole('button', { name: 'Back from Change theme' }))
    await park(ctx)
    await settle(ctx)
    await expectInput(ctx.page)
  } },
  // 运行一个动作：行尾转圈，其余行变淡；输入框只读。
  { name: 'run-pending', run: async (ctx) => {
    await focusInput(ctx)
    await ctx.key('ControlOrMeta+a')
    await ctx.type('copy link', 80)
    await advanceClock(ctx.page, 100)
    await ctx.key('Enter')
    await advanceClock(ctx.page, 300)
    await finishAnimations(ctx.page)
    await expectInput(ctx.page)
  } },
  // 完成：行尾打勾，停一会儿。
  { name: 'run-done', run: async (ctx) => {
    await advanceClock(ctx.page, 500)
    await finishAnimations(ctx.page)
    await expectInput(ctx.page)
  } },
  // 停够之后关闭。
  { name: 'run-closed', run: async (ctx) => {
    await advanceClock(ctx.page, 600)
    await settle(ctx)
    await expectInput(ctx.page)
  } },
  // 再打开：Recent 里有刚运行的 Copy link。
  { name: 'recent', run: keys(['ArrowDown']) },
  // 链接行没有 Promise，直接打勾然后关闭。
  { name: 'run-link', run: async (ctx) => {
    await focusInput(ctx)
    await ctx.key('ControlOrMeta+a')
    await ctx.type('changelog', 80)
    await advanceClock(ctx.page, 100)
    await ctx.key('Enter')
    await advanceClock(ctx.page, 100)
    await finishAnimations(ctx.page)
    await expectInput(ctx.page)
  } },
  { name: 'run-link-closed', run: async (ctx) => {
    await settle(ctx, 600)
    await expectInput(ctx.page)
  } },
  // ⌘K / Ctrl+K：输入框聚焦时打开并全选，再按一次关闭。
  { name: 'hotkey-open', run: keys(['Control+k']) },
  { name: 'hotkey-close', run: keys(['Control+k']) },
  // 点外面：输入框失焦，面板关闭。
  { name: 'outside-close', run: async (ctx) => {
    await focusInput(ctx)
    await ctx.key('ArrowDown')
    await settle(ctx)
    const box = await ctx.root.boundingBox()
    if (!box)
      throw new Error('找不到容器')
    await ctx.page.mouse.move(box.x + 20, box.y + box.height - 20)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
    await settle(ctx)
  } },
])
