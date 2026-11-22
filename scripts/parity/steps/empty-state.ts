import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// upstreamCss：把 a11y-adjustments.json 里记录的 empty-state 对比度调整套到上游上，比较只看这些有意改动以外的部分：
// 页头的项目数量（亮色 zinc-400 → 500，暗色 zinc-500 → 400）、按住行时的说明文字（亮色 zinc-500 → 600）、
// 行里方块的渐变（#7c3aed → #db2777，示意图里的方块和进度条不改）、删除按钮的图标（亮色 zinc-400 → 500，悬停仍是 rose-500）、
// 所有按钮和删除按钮的聚焦环（亮色 zinc-500，暗色 zinc-400）、重命名输入框的 ring（两边 zinc-500）。
// 最后两条是环境差异，不是对比度调整：文档站给 ::selection 配了绿色（只排除演示区不行，见 docs.css），上游是浏览器默认的蓝色；
// 重命名框一聚焦就全选文字、按住行再拖开也会选中文字，选区颜色会让整段文字都算成差异，所以把上游的选区色对齐到文档站的。
export const options = defineStepOptions({
  upstreamCss: `
    html:not(.dark) .preview-surface .text-zinc-400.tabular-nums { color: ${ZINC_500} !important; }
    html.dark .preview-surface .dark\\:text-zinc-500.tabular-nums { color: ${ZINC_400} !important; }
    html:not(.dark) .preview-surface .group:active .h-\\[18px\\].text-zinc-500 { color: oklch(44.2% 0.017 285.786) !important; }
    .preview-surface li span.size-9 { background: linear-gradient(135deg, #7c3aed, #db2777) !important; }
    html:not(.dark) .preview-surface li button.text-zinc-400:not(:hover) { color: ${ZINC_500} !important; }
    html:not(.dark) .preview-surface button.focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_500} !important; }
    html.dark .preview-surface button.focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_400} !important; }
    .preview-surface input.ring-1 { --tw-ring-color: ${ZINC_500} !important; }
    html:not(.dark) ::selection { background: rgb(21 133 42 / 0.2) !important; }
    html.dark ::selection { background: rgb(76 199 100 / 0.3) !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态会累积（项目都是最新的在最上面，最老的一行和示意图里的卡片共用 layoutId）。
// 弹簧、进出场、滚动数字都是 motion 动画：每个静止步骤末尾 settle；动画中途的帧用 info。
// 导入 1600ms 后完成（假时钟），进度条是 Web Animations，所以导入中途只能是 info。

const newProject = (root: Locator): Locator => root.getByRole('button', { name: 'New project', exact: true })
const importButton = (root: Locator): Locator => root.getByRole('button', { name: 'Import', exact: true })
const headerNew = (root: Locator): Locator => root.getByRole('button', { name: 'New', exact: true })
const rows = (root: Locator): Locator => root.locator('li')
const deleteButton = (root: Locator, index: number): Locator => root.getByRole('button', { name: /^Delete / }).nth(index)

async function settle({ page }: StepContext, ms = 400): Promise<void> {
  await advanceClock(page, ms)
  await finishAnimations(page)
}

// 指针停在演示卡片外的空白处（容器的内边距里）。
async function park({ page, root }: StepContext): Promise<void> {
  const rect = await root.boundingBox()
  if (!rect)
    throw new Error('找不到容器')
  await page.mouse.move(rect.x + 10, rect.y + 10)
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

// 页头的数量：滚动数字离场的那一层可能还在，取最后一层。
async function expectCount({ root, side }: StepContext, expected: number): Promise<void> {
  const text = await root.locator('span.tabular-nums > span').evaluate(el => el.lastElementChild?.textContent?.trim() ?? '')
  if (text !== String(expected))
    throw new Error(`数量应该是 ${expected}，实际 “${text}”（${side}）`)
}

// 每一行的名字（正在编辑的行取输入框的值），最新的在最前。
async function expectNames({ root, side }: StepContext, expected: string[]): Promise<void> {
  const names = await rows(root).evaluateAll(items => items.map((li) => {
    const input = li.querySelector('input')
    return input ? `[${input.value}]` : li.querySelector('span.font-medium')?.textContent?.trim() ?? ''
  }))
  if (names.join('|') !== expected.join('|'))
    throw new Error(`行应该是 ${expected.join(' | ')}，实际 ${names.join(' | ')}（${side}）`)
}

async function expectMeta({ root, side }: StepContext, index: number, expected: string): Promise<void> {
  const text = await rows(root).nth(index).evaluate(li => li.querySelector('span.h-\\[18px\\]')?.lastElementChild?.textContent?.trim() ?? '')
  if (text !== expected)
    throw new Error(`第 ${index} 行的说明应该是 “${expected}”，实际 “${text}”（${side}）`)
}

// 变形（layoutId）结束后行和示意图卡片的内联 transform 要回到 none（motion-v 的投影重置坑）。
async function expectTransformRest({ page, side }: StepContext): Promise<void> {
  const bad = await page.evaluate(() => {
    const stage = document.querySelector('.preview-surface, .stage')
    const els = [...(stage?.querySelectorAll('li, .border-dashed') ?? [])] as HTMLElement[]
    // 假时钟下弹簧的尾巴会留下 0.0x px 的位移或 0.000x 的缩放，不算：只有离开静止点超过 0.5px 或 0.01 才是没复位。
    const parts = (t: string, fn: string): number[] => (t.match(new RegExp(`${fn}\\(([^)]*)\\)`))?.[1] ?? '').split(',').filter(Boolean).map(Number.parseFloat)
    const away = (t: string): boolean => parts(t, 'translate3d').some(v => Math.abs(v) > 0.5) || parts(t, 'scale').some(v => Math.abs(v - 1) > 0.01)
    return els.map(el => el.style.transform).filter(t => t !== '' && t !== 'none' && away(t))
  })
  // 只查我们这一侧：上游（motion/react）在假时钟下偶尔会把行留在残余位移上（见汇报），那是工具限制，不是要对齐的行为。
  if (bad.length && side === 'ours')
    throw new Error(`变形结束后内联 transform 应该是 none，实际 ${bad.join(' / ')}（${side}）`)
}

async function expectEmptyState({ root, side }: StepContext): Promise<void> {
  if (await root.getByText('No projects yet').count() !== 1 || await rows(root).count() !== 0)
    throw new Error(`应该回到空状态（${side}）`)
}

function advance(ms: number) {
  return async ({ page }: StepContext): Promise<void> => advanceClock(page, ms)
}

// 键盘模式：先按一下 Shift，聚焦环才显示；用定位器聚焦，不用 Tab。
async function focusWith(ctx: StepContext, target: Locator): Promise<void> {
  await park(ctx)
  await ctx.key('Shift')
  await target.focus()
}

export default defineSteps([
  // 入场的 stagger（标题、说明、按钮依次浮现）是 motion 动画：上游页面偶尔在快进之后才刚开始播，第一帧会截到还没浮现的状态，所以先 settle。
  { name: 'rest', run: async (ctx) => {
    await settle(ctx, 600)
  } },
  // 悬停主按钮：背后的卡片更展开，前面的卡片抬起（primed）。
  { name: 'hover-new-project', run: async (ctx) => {
    await ctx.hover(newProject(ctx.root))
    await settle(ctx)
  } },
  { name: 'pressed-new-project', run: async (ctx) => {
    await ctx.down(newProject(ctx.root))
    await settle(ctx)
  } },
  // 指针移到别处再松开，不会点击，状态不变。
  { name: 'released-away', run: async (ctx) => {
    await park(ctx)
    await ctx.up()
    await settle(ctx)
    await expectEmptyState(ctx)
  } },
  { name: 'hover-import', run: async (ctx) => {
    await ctx.hover(importButton(ctx.root))
    await settle(ctx)
  } },
  { name: 'pressed-import', run: async (ctx) => {
    await ctx.down(importButton(ctx.root))
    await settle(ctx)
  } },
  { name: 'released-away-import', run: async (ctx) => {
    await park(ctx)
    await ctx.up()
    await settle(ctx)
    await expectEmptyState(ctx)
  } },
  // 键盘聚焦主按钮：聚焦环加 primed 的抬起。
  { name: 'kbd-focus-new-project', run: async (ctx) => {
    await focusWith(ctx, newProject(ctx.root))
    await settle(ctx, 200)
    await expectActive(ctx, 'BUTTON:New project')
  } },
  // Enter：示意图的卡片变成第一行，名字框拿到焦点并全选。
  { name: 'first-project-mid', run: async (ctx) => {
    await ctx.key('Enter')
  }, advance: 100, check: 'info' },
  { name: 'first-project-mid-2', run: advance(120), check: 'info' },
  { name: 'first-project-editing', run: async (ctx) => {
    await settle(ctx, 500)
    await expectCount(ctx, 1)
    await expectNames(ctx, ['[Untitled project]'])
    await expectActive(ctx, 'INPUT:Project name')
    await expectTransformRest(ctx)
  } },
  // 输入名字，Enter 失焦：名字落定，焦点回到 body。
  { name: 'first-project-renamed', run: async (ctx) => {
    await ctx.type('Acme Docs', 20)
    await ctx.key('Enter')
    await settle(ctx)
    await expectNames(ctx, ['Acme Docs'])
    await expectActive(ctx, 'BODY')
  } },
  // 行的悬停（zinc-50 底，出现删除按钮）和按住（zinc-100 底）。
  { name: 'hover-row', run: async (ctx) => {
    await ctx.hover(rows(ctx.root).first())
    await settle(ctx)
  } },
  { name: 'pressed-row', run: async (ctx) => {
    await ctx.down(rows(ctx.root).first())
    await settle(ctx)
  } },
  { name: 'released-away-row', run: async (ctx) => {
    await park(ctx)
    await ctx.up()
    await settle(ctx)
  } },
  { name: 'hover-delete', run: async (ctx) => {
    await ctx.hover(deleteButton(ctx.root, 0))
    await settle(ctx)
  } },
  { name: 'kbd-focus-delete', run: async (ctx) => {
    await focusWith(ctx, deleteButton(ctx.root, 0))
    await settle(ctx, 200)
    await expectActive(ctx, 'BUTTON:Delete Acme Docs')
  } },
  // 页头的 New：第二行在上面，旧的一行往下挤，数量往上滚。
  { name: 'header-new-mid', run: async (ctx) => {
    await ctx.click(headerNew(ctx.root))
  }, advance: 80, check: 'info' },
  { name: 'header-new-editing', run: async (ctx) => {
    await settle(ctx, 500)
    await expectCount(ctx, 2)
    await expectNames(ctx, ['[Untitled project]', 'Acme Docs'])
    await expectActive(ctx, 'INPUT:Project name')
    await expectTransformRest(ctx)
  } },
  // Escape 也是失焦：名字不变。
  { name: 'escape-keeps-name', run: async (ctx) => {
    await ctx.key('Escape')
    await settle(ctx)
    await expectNames(ctx, ['Untitled project', 'Acme Docs'])
    await expectActive(ctx, 'BODY')
  } },
  // 键盘：聚焦页头的 New，Enter 新建；清空名字再 Enter，名字保持原样。
  { name: 'kbd-focus-header-new', run: async (ctx) => {
    await focusWith(ctx, headerNew(ctx.root))
    await settle(ctx, 200)
    await expectActive(ctx, 'BUTTON:New')
  } },
  { name: 'kbd-header-new-editing', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx, 500)
    await expectCount(ctx, 3)
    await expectActive(ctx, 'INPUT:Project name')
  } },
  { name: 'empty-name-keeps', run: async (ctx) => {
    await ctx.key('ControlOrMeta+a')
    await ctx.key('Backspace')
    await ctx.key('Enter')
    await settle(ctx)
    await expectNames(ctx, ['Untitled project', 'Untitled project', 'Acme Docs'])
    await expectActive(ctx, 'BODY')
  } },
  // 第四个：点一下空白处失焦，前后有空格的名字会被 trim。
  { name: 'click-away-renames', run: async (ctx) => {
    await ctx.click(headerNew(ctx.root))
    await settle(ctx, 500)
    await ctx.type('  Xray  ', 20)
    await park(ctx)
    await ctx.page.mouse.down()
    await ctx.page.mouse.up()
    await settle(ctx)
    await expectCount(ctx, 4)
    await expectNames(ctx, ['Xray', 'Untitled project', 'Untitled project', 'Acme Docs'])
    await expectActive(ctx, 'BODY')
  } },
  // 键盘删除：被删除的按钮带着焦点离开，焦点落到 body（两边一致）；数量往下滚。
  { name: 'kbd-delete-mid', run: async (ctx) => {
    await focusWith(ctx, deleteButton(ctx.root, 0))
    await ctx.key('Enter')
  }, advance: 80, check: 'info' },
  { name: 'kbd-deleted', run: async (ctx) => {
    await settle(ctx, 400)
    await expectCount(ctx, 3)
    await expectNames(ctx, ['Untitled project', 'Untitled project', 'Acme Docs'])
    await expectActive(ctx, 'BODY')
  } },
  { name: 'click-delete-mid', run: async (ctx) => {
    await ctx.click(deleteButton(ctx.root, 0))
    await park(ctx)
  }, advance: 80, check: 'info' },
  { name: 'click-deleted', run: async (ctx) => {
    await settle(ctx)
    await expectCount(ctx, 2)
    await expectNames(ctx, ['Untitled project', 'Acme Docs'])
  } },
  { name: 'click-delete-2-mid', run: async (ctx) => {
    await ctx.click(deleteButton(ctx.root, 0))
    await park(ctx)
  }, advance: 80, check: 'info' },
  { name: 'click-deleted-2', run: async (ctx) => {
    await settle(ctx)
    await expectCount(ctx, 1)
    await expectNames(ctx, ['Acme Docs'])
    await expectTransformRest(ctx)
  } },
  // 删掉最后一行：它变回示意图里的卡片。
  { name: 'back-to-empty-mid', run: async (ctx) => {
    await ctx.click(deleteButton(ctx.root, 0))
    await park(ctx)
  }, advance: 100, check: 'info' },
  { name: 'back-to-empty-mid-2', run: advance(120), check: 'info' },
  { name: 'back-to-empty', run: async (ctx) => {
    await settle(ctx, 600)
    await expectCount(ctx, 0)
    await expectEmptyState(ctx)
    await expectTransformRest(ctx)
  } },
  // 导入：行带进度条，删除按钮禁用，说明换成 Copying…，1600ms 后变成 Imported…
  { name: 'import-mid', run: async (ctx) => {
    await ctx.click(importButton(ctx.root))
    await park(ctx)
  }, advance: 700, check: 'info' },
  { name: 'importing', run: async (ctx) => {
    await settle(ctx, 200)
    await expectCount(ctx, 1)
    await expectNames(ctx, ['kokonutui'])
    await expectMeta(ctx, 0, 'Copying 142 files from GitHub')
    if (!await deleteButton(ctx.root, 0).isDisabled())
      throw new Error(`导入中删除按钮应该禁用（${ctx.side}）`)
    await expectTransformRest(ctx)
  } },
  { name: 'imported', run: async (ctx) => {
    await settle(ctx, 900)
    await expectMeta(ctx, 0, 'Imported from GitHub · 142 files')
    if (await deleteButton(ctx.root, 0).isDisabled())
      throw new Error(`导入完成后删除按钮应该可用（${ctx.side}）`)
  } },
  // 已有一行时再新建：新行在上，github 那行成了最老的一行（带 layoutId）。
  { name: 'new-above-import-mid', run: async (ctx) => {
    await ctx.click(headerNew(ctx.root))
    await park(ctx)
  }, advance: 100, check: 'info' },
  { name: 'new-above-import', run: async (ctx) => {
    await settle(ctx, 500)
    await expectCount(ctx, 2)
    await expectNames(ctx, ['[Untitled project]', 'kokonutui'])
    await expectActive(ctx, 'INPUT:Project name')
    await expectTransformRest(ctx)
  } },
  { name: 'rename-second', run: async (ctx) => {
    await ctx.type('Blog', 20)
    await ctx.key('Enter')
    await settle(ctx)
    await expectNames(ctx, ['Blog', 'kokonutui'])
  } },
  // 悬停删除按钮：图标变 rose-500。
  { name: 'hover-delete-red', run: async (ctx) => {
    await ctx.hover(rows(ctx.root).nth(1))
    await ctx.hover(deleteButton(ctx.root, 1))
    await settle(ctx)
  } },
  // 删掉导入的那一行（最老的），再删另一行：回到空状态。
  { name: 'delete-imported', run: async (ctx) => {
    await ctx.click(deleteButton(ctx.root, 1))
    await park(ctx)
    await settle(ctx)
    await expectNames(ctx, ['Blog'])
    await expectCount(ctx, 1)
    await expectTransformRest(ctx)
  } },
  { name: 'delete-last-mid', run: async (ctx) => {
    await ctx.click(deleteButton(ctx.root, 0))
    await park(ctx)
  }, advance: 100, check: 'info' },
  { name: 'empty-again', run: async (ctx) => {
    await settle(ctx, 700)
    await expectEmptyState(ctx)
    await expectCount(ctx, 0)
    await expectTransformRest(ctx)
  } },
  // 空状态里用鼠标点主按钮：悬停时已经抬起，点击后 primed 复位。
  { name: 'mouse-new-project', run: async (ctx) => {
    await ctx.click(newProject(ctx.root))
    await settle(ctx, 600)
    await expectCount(ctx, 1)
    await expectActive(ctx, 'INPUT:Project name')
    await expectTransformRest(ctx)
  } },
])
