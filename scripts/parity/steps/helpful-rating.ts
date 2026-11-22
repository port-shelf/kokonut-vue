import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示（整张卡片，选了答案后展开原因、文本框和发送按钮）比默认的 720×400 容器高。
// upstreamCss：把 a11y-adjustments.json 里记录的 helpful-rating 对比度调整套到上游上，比较只看这些有意改动以外的部分：
// 选中的色块（Meh 橙 → orange-600、Okay 灰 → zinc-500、Good 蓝 → sky-600、Love it 绿 → emerald-600；Awful 不改。
// 上游的色块用内联 background-color 写颜色，按它序列化后的 rgb 值匹配）、
// 选项、原因标签、文本框、发送按钮的聚焦环（亮色 zinc-500，暗色 zinc-400）、文本框占位文字（亮色 zinc-400 → 600，暗色 zinc-500 → 400）。
export const options = defineStepOptions({
  box: { height: 500 },
  upstreamCss: `
    .preview-surface [role="radio"] > span[style*="249, 115, 22"] { background-color: #ea580c !important; }
    .preview-surface [role="radio"] > span[style*="161, 161, 170"] { background-color: #71717a !important; }
    .preview-surface [role="radio"] > span[style*="14, 165, 233"] { background-color: #0284c7 !important; }
    .preview-surface [role="radio"] > span[style*="16, 185, 129"] { background-color: #059669 !important; }
    html:not(.dark) .preview-surface .focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_500} !important; }
    html.dark .preview-surface .focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_400} !important; }
    html:not(.dark) .preview-surface textarea::placeholder { color: oklch(44.2% 0.017 285.786) !important; }
    html.dark .preview-surface textarea::placeholder { color: ${ZINC_400} !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态会累积。
// 脸、色块（layoutId）、展开的区域、原因标签（layout）、文字进出场都是 motion 动画：每个静止步骤末尾 settle；动画中途的帧用 info。
// 上游的键盘行为：方向键（右下 +1，左上 -1，首尾循环）移动焦点并选中，roving tabindex（选中的那个，没选时是 Okay）；
// 没有 Home / End，空格和回车是按钮自带的点击。

const LEVELS = ['Awful', 'Meh', 'Okay', 'Good', 'Love it']

const radio = (root: Locator, label: string): Locator => root.getByRole('radio', { name: label, exact: true })
const chip = (root: Locator, label: string): Locator => root.getByRole('button', { name: label, exact: true })
const note = (root: Locator): Locator => root.getByLabel('Anything else?', { exact: true })
const send = (root: Locator): Locator => root.getByRole('button', { name: 'Send feedback', exact: true })
const again = (root: Locator): Locator => root.getByRole('button', { name: 'Change my answer', exact: true })

async function settle({ page }: StepContext, ms = 500): Promise<void> {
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
    if (el === document.body)
      return 'BODY'
    return `${el?.tagName}:${el?.getAttribute('role') ?? ''}:${el?.getAttribute('aria-label') ?? el?.textContent?.trim()}`
  })
}

async function expectActive(ctx: StepContext, expected: string): Promise<void> {
  const label = await activeLabel(ctx)
  if (label !== expected)
    throw new Error(`焦点应该在 ${expected}，实际 ${label}（${ctx.side}）`)
}

const expectRadio = (ctx: StepContext, label: string): Promise<void> => expectActive(ctx, `BUTTON:radio:${label}`)

// 五个选项的 aria-checked 和 tabindex：选中的是 index，tabindex 为 0 的是 tabbable（roving）。
async function expectRadios({ root, side }: StepContext, checked: number | null, tabbable: number): Promise<void> {
  const state = await root.locator('[role="radio"]').evaluateAll(items => items.map(el => `${el.getAttribute('aria-checked')}/${el.getAttribute('tabindex')}`))
  const expected = LEVELS.map((_, i) => `${i === checked}/${i === tabbable ? 0 : -1}`)
  if (state.join(' ') !== expected.join(' '))
    throw new Error(`选项的 aria-checked/tabindex 应该是 ${expected.join(' ')}，实际 ${state.join(' ')}（${side}）`)
}

// 小脸下面的两行字：问题（或感谢）和当前的标签；离场的那一层可能还在，取最后一层。
async function expectTexts({ root, side }: StepContext, title: string, label: string): Promise<void> {
  const actualTitle = (await root.locator('.relative.h-6 > p').last().textContent())?.trim()
  const actualLabel = (await root.locator('.relative.h-5 > p').last().textContent())?.trim()
  if (actualTitle !== title || actualLabel !== label)
    throw new Error(`文字应该是 “${title}” / “${label}”，实际 “${actualTitle}” / “${actualLabel}”（${side}）`)
}

// 被选中（aria-pressed）的原因标签。
async function expectChips({ root, side }: StepContext, expected: string[]): Promise<void> {
  const on = await root.locator('button[aria-pressed="true"]').evaluateAll(items => items.map(el => el.textContent?.trim() ?? ''))
  if (on.join('|') !== expected.join('|'))
    throw new Error(`选中的原因应该是 ${expected.join(' | ')}，实际 ${on.join(' | ')}（${side}）`)
}

// 当前显示的原因标签：问句和一排标签。
async function expectChoices({ root, side }: StepContext, expected: string[]): Promise<void> {
  const all = await root.locator('button[aria-pressed]').evaluateAll(items => items.map(el => el.textContent?.trim() ?? ''))
  if (all.join('|') !== expected.join('|'))
    throw new Error(`原因标签应该是 ${expected.join(' | ')}，实际 ${all.join(' | ')}（${side}）`)
}

async function expectPrompt({ root, side }: StepContext, expected: string): Promise<void> {
  const text = await root.locator('.relative.h-9 > p').last().textContent()
  if (text?.trim() !== expected)
    throw new Error(`问句应该是 “${expected}”，实际 “${text?.trim()}”（${side}）`)
}

// 变形、展开结束后，选中的色块、原因标签的内联 transform 要回到 none（motion-v 的投影重置坑）。只查我们这一侧。
async function expectTransformRest({ page, side }: StepContext): Promise<void> {
  const bad = await page.evaluate(() => {
    const stage = document.querySelector('.preview-surface, .stage')
    const els = [...(stage?.querySelectorAll('[role="radio"] > span, button[aria-pressed]') ?? [])] as HTMLElement[]
    const parts = (t: string, fn: string): number[] => (t.match(new RegExp(`${fn}\\(([^)]*)\\)`))?.[1] ?? '').split(',').filter(Boolean).map(Number.parseFloat)
    const away = (t: string): boolean => parts(t, 'translate3d').some(v => Math.abs(v) > 0.5) || parts(t, 'scale').some(v => Math.abs(v - 1) > 0.01)
    return els.map(el => el.style.transform).filter(t => t !== '' && t !== 'none' && away(t))
  })
  if (bad.length && side === 'ours')
    throw new Error(`内联 transform 应该是 none，实际 ${bad.join(' / ')}（${side}）`)
}

// 键盘模式：先按一下 Shift，聚焦环才显示；用定位器聚焦，不用 Tab。
async function focusWith(ctx: StepContext, target: Locator): Promise<void> {
  await park(ctx)
  await ctx.key('Shift')
  await target.focus()
}

function advance(ms: number) {
  return async ({ page }: StepContext): Promise<void> => advanceClock(page, ms)
}

// 鼠标选一个答案：焦点跟着点击落在这个选项上。
function mousePick(label: string, index: number, texts: [string, string]) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(radio(ctx.root, label))
    await settle(ctx)
    await expectRadio(ctx, label)
    await expectRadios(ctx, index, index)
    await expectTexts(ctx, ...texts)
    await expectTransformRest(ctx)
  }
}

// 键盘按方向键：焦点和选中一起移到下一个。
function arrow(key: string, label: string, index: number) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.key(key)
    await settle(ctx)
    await expectRadio(ctx, label)
    await expectRadios(ctx, index, index)
    await expectTransformRest(ctx)
  }
}

export default defineSteps([
  { name: 'rest', run: async (ctx) => {
    await settle(ctx)
    await expectRadios(ctx, null, 2)
    await expectTexts(ctx, 'Was this page helpful?', 'Okay')
  } },
  // 悬停一个选项：脸跟着它变（预览），朝它那边歪；背景 zinc-200，图标 zinc-800。
  { name: 'hover-awful', run: async (ctx) => {
    await ctx.hover(radio(ctx.root, 'Awful'))
    await settle(ctx)
    await expectTexts(ctx, 'Was this page helpful?', 'Awful')
  } },
  { name: 'hover-love-it', run: async (ctx) => {
    await ctx.hover(radio(ctx.root, 'Love it'))
    await settle(ctx)
    await expectTexts(ctx, 'Was this page helpful?', 'Love it')
  } },
  // 按住（active：zinc-300 底），移到别处再松开，不会点击：状态不变。
  { name: 'pressed-good', run: async (ctx) => {
    await ctx.down(radio(ctx.root, 'Good'))
    await settle(ctx)
  } },
  { name: 'released-away', run: async (ctx) => {
    await park(ctx)
    await ctx.page.mouse.up()
    await settle(ctx)
    await expectRadios(ctx, null, 2)
    await expectTexts(ctx, 'Was this page helpful?', 'Okay')
  } },
  // 鼠标选 Awful：色块出现并变成 rose，下面展开原因、文本框、发送。
  { name: 'pick-awful-mid', run: async (ctx) => {
    await ctx.click(radio(ctx.root, 'Awful'))
  }, advance: 80, check: 'info' },
  { name: 'pick-awful-mid-2', run: advance(100), check: 'info' },
  { name: 'pick-awful', run: async (ctx) => {
    await settle(ctx)
    await expectRadio(ctx, 'Awful')
    await expectRadios(ctx, 0, 0)
    await expectTexts(ctx, 'Was this page helpful?', 'Awful')
    await expectPrompt(ctx, 'What went wrong?')
    await expectChoices(ctx, ['Hard to follow', 'Missing an example', 'Out of date', 'Code didn\'t work'])
    await expectTransformRest(ctx)
  } },
  // 色块滑到 Meh（共用的 layoutId）：中途帧是 info。
  { name: 'pick-meh-mid', run: async (ctx) => {
    await ctx.click(radio(ctx.root, 'Meh'))
  }, advance: 60, check: 'info' },
  { name: 'pick-meh-mid-2', run: advance(60), check: 'info' },
  { name: 'pick-meh', run: async (ctx) => {
    await settle(ctx)
    await expectRadio(ctx, 'Meh')
    await expectRadios(ctx, 1, 1)
    await expectPrompt(ctx, 'What went wrong?')
  } },
  // 跨过中线（Okay 起是正面）：问句换成 What helped most?，原因标签整排换掉。
  { name: 'pick-okay-mid', run: async (ctx) => {
    await ctx.click(radio(ctx.root, 'Okay'))
  }, advance: 100, check: 'info' },
  { name: 'pick-okay', run: mousePick('Okay', 2, ['Was this page helpful?', 'Okay']) },
  { name: 'pick-okay-prompt', run: async (ctx) => {
    await expectPrompt(ctx, 'What helped most?')
    await expectChoices(ctx, ['Clear steps', 'Good examples', 'Found it fast'])
  } },
  { name: 'pick-good', run: mousePick('Good', 3, ['Was this page helpful?', 'Good']) },
  { name: 'pick-love-it', run: mousePick('Love it', 4, ['Was this page helpful?', 'Love it']) },
  // 选原因：标签变黑底、前面长出对勾；再选一个；再点一次取消。
  { name: 'chip-on-mid', run: async (ctx) => {
    await ctx.click(chip(ctx.root, 'Good examples'))
  }, advance: 60, check: 'info' },
  { name: 'chip-on', run: async (ctx) => {
    await settle(ctx)
    await expectChips(ctx, ['Good examples'])
    await expectActive(ctx, 'BUTTON::Good examples')
    await expectTransformRest(ctx)
  } },
  { name: 'chip-on-second', run: async (ctx) => {
    await ctx.click(chip(ctx.root, 'Clear steps'))
    await settle(ctx)
    await expectChips(ctx, ['Clear steps', 'Good examples'])
    await expectTransformRest(ctx)
  } },
  { name: 'chip-off', run: async (ctx) => {
    await ctx.click(chip(ctx.root, 'Good examples'))
    await settle(ctx)
    await expectChips(ctx, ['Clear steps'])
  } },
  // 文本框：点一下聚焦（聚焦环），输入文字。
  { name: 'note-focus', run: async (ctx) => {
    await ctx.click(note(ctx.root))
    await settle(ctx)
    await expectActive(ctx, 'TEXTAREA::Anything else?')
  } },
  { name: 'note-typed', run: async (ctx) => {
    await ctx.type('The steps were clear.', 20)
    await settle(ctx)
    const value = await note(ctx.root).inputValue()
    if (value !== 'The steps were clear.')
      throw new Error(`文本框的值不对：${value}（${ctx.side}）`)
  } },
  // 悬停、按住发送按钮。
  { name: 'hover-send', run: async (ctx) => {
    await ctx.hover(send(ctx.root))
    await settle(ctx)
  } },
  { name: 'pressed-send', run: async (ctx) => {
    await ctx.down(send(ctx.root))
    await settle(ctx)
  } },
  { name: 'released-away-send', run: async (ctx) => {
    await park(ctx)
    await ctx.page.mouse.up()
    await settle(ctx)
    await expectTexts(ctx, 'Was this page helpful?', 'Love it')
  } },

  // ---- 键盘：用定位器聚焦选中的那个（roving tabindex 的 tabbable），断言焦点 ----
  { name: 'kbd-focus-selected', run: async (ctx) => {
    await focusWith(ctx, radio(ctx.root, 'Love it'))
    await settle(ctx, 200)
    await expectRadio(ctx, 'Love it')
    await expectRadios(ctx, 4, 4)
  } },
  { name: 'kbd-arrow-left-good', run: arrow('ArrowLeft', 'Good', 3) },
  { name: 'kbd-arrow-up-okay', run: arrow('ArrowUp', 'Okay', 2) },
  // 跨中线：原因标签整排换成负面的，已选的原因清空；焦点留在选项上。
  { name: 'kbd-arrow-left-meh-mid', run: async (ctx) => {
    await ctx.key('ArrowLeft')
  }, advance: 80, check: 'info' },
  { name: 'kbd-arrow-left-meh', run: async (ctx) => {
    await settle(ctx)
    await expectRadio(ctx, 'Meh')
    await expectRadios(ctx, 1, 1)
    await expectPrompt(ctx, 'What went wrong?')
    await expectChips(ctx, [])
    await expectTransformRest(ctx)
  } },
  { name: 'kbd-arrow-up-awful', run: arrow('ArrowUp', 'Awful', 0) },
  // 到头了继续按：循环到 Love it，再循环回 Awful。
  { name: 'kbd-wrap-left-love-it', run: arrow('ArrowLeft', 'Love it', 4) },
  { name: 'kbd-wrap-right-awful', run: arrow('ArrowRight', 'Awful', 0) },
  { name: 'kbd-arrow-down-meh', run: arrow('ArrowDown', 'Meh', 1) },
  // 上游没有 Home / End：按了什么也不会发生，焦点和选中都不变。
  { name: 'kbd-end-ignored', run: async (ctx) => {
    await ctx.key('End')
    await settle(ctx, 200)
    await expectRadio(ctx, 'Meh')
    await expectRadios(ctx, 1, 1)
  } },
  { name: 'kbd-home-ignored', run: async (ctx) => {
    await ctx.key('Home')
    await settle(ctx, 200)
    await expectRadio(ctx, 'Meh')
    await expectRadios(ctx, 1, 1)
  } },
  // 聚焦一个没选中的选项（预览它的脸，色块还在 Meh），回车点击选中它。
  { name: 'kbd-focus-unselected', run: async (ctx) => {
    await radio(ctx.root, 'Good').focus()
    await settle(ctx, 200)
    await expectRadio(ctx, 'Good')
    await expectRadios(ctx, 1, 1)
    await expectTexts(ctx, 'Was this page helpful?', 'Good')
  } },
  { name: 'kbd-enter-picks-good', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx)
    await expectRadio(ctx, 'Good')
    await expectRadios(ctx, 3, 3)
    await expectPrompt(ctx, 'What helped most?')
  } },
  { name: 'kbd-focus-unselected-2', run: async (ctx) => {
    await radio(ctx.root, 'Love it').focus()
    await settle(ctx, 200)
    await expectRadio(ctx, 'Love it')
    await expectRadios(ctx, 3, 3)
  } },
  { name: 'kbd-space-picks-love-it', run: async (ctx) => {
    await ctx.key('Space')
    await settle(ctx)
    await expectRadio(ctx, 'Love it')
    await expectRadios(ctx, 4, 4)
  } },
  // 键盘选原因：聚焦标签，空格切换。
  { name: 'kbd-focus-chip', run: async (ctx) => {
    await focusWith(ctx, chip(ctx.root, 'Found it fast'))
    await settle(ctx, 200)
    await expectActive(ctx, 'BUTTON::Found it fast')
  } },
  { name: 'kbd-space-chip-on', run: async (ctx) => {
    await ctx.key('Space')
    await settle(ctx)
    await expectChips(ctx, ['Found it fast'])
    await expectActive(ctx, 'BUTTON::Found it fast')
  } },
  { name: 'kbd-focus-note', run: async (ctx) => {
    await focusWith(ctx, note(ctx.root))
    await settle(ctx, 200)
    await expectActive(ctx, 'TEXTAREA::Anything else?')
  } },
  { name: 'kbd-note-typed', run: async (ctx) => {
    await ctx.type('Quick to scan.', 20)
    await settle(ctx, 200)
  } },
  { name: 'kbd-focus-send', run: async (ctx) => {
    await focusWith(ctx, send(ctx.root))
    await settle(ctx, 200)
    await expectActive(ctx, 'BUTTON::Send feedback')
  } },
  // 回车发送：脸跳一下、变成笑脸（颜色是答案的颜色），文字换成感谢；发送按钮带着焦点离开，焦点落到 body。
  { name: 'kbd-send-mid', run: async (ctx) => {
    await ctx.key('Enter')
  }, advance: 100, check: 'info' },
  { name: 'kbd-send-mid-2', run: advance(150), check: 'info' },
  { name: 'kbd-sent', run: async (ctx) => {
    await settle(ctx, 800)
    await expectTexts(ctx, 'Thanks, that helps', 'We read every note.')
    await expectActive(ctx, 'BODY')
    if (await ctx.root.getByRole('radio').count() !== 0)
      throw new Error(`发送后选项应该消失（${ctx.side}）`)
  } },
  { name: 'hover-again', run: async (ctx) => {
    await ctx.hover(again(ctx.root))
    await settle(ctx)
  } },
  { name: 'kbd-focus-again', run: async (ctx) => {
    await focusWith(ctx, again(ctx.root))
    await settle(ctx, 200)
    await expectActive(ctx, 'BUTTON::Change my answer')
  } },
  // 回车：回到初始状态（选项、问句），“Change my answer”离场，焦点落到 body。
  { name: 'kbd-reset-mid', run: async (ctx) => {
    await ctx.key('Enter')
  }, advance: 80, check: 'info' },
  { name: 'kbd-reset', run: async (ctx) => {
    await settle(ctx, 800)
    await expectRadios(ctx, null, 2)
    await expectTexts(ctx, 'Was this page helpful?', 'Okay')
    await expectActive(ctx, 'BODY')
    if (await note(ctx.root).count() !== 0)
      throw new Error(`重置后文本框应该消失（${ctx.side}）`)
  } },
  // 重置后第一次用键盘选：聚焦 tabbable 的 Okay，方向键右选中 Good（展开原因，文本框是空的）。
  { name: 'kbd-focus-okay', run: async (ctx) => {
    await focusWith(ctx, radio(ctx.root, 'Okay'))
    await settle(ctx, 200)
    await expectRadio(ctx, 'Okay')
    await expectTexts(ctx, 'Was this page helpful?', 'Okay')
  } },
  { name: 'kbd-first-pick-mid', run: async (ctx) => {
    await ctx.key('ArrowRight')
  }, advance: 80, check: 'info' },
  { name: 'kbd-first-pick-good', run: async (ctx) => {
    await settle(ctx)
    await expectRadio(ctx, 'Good')
    await expectRadios(ctx, 3, 3)
    await expectChips(ctx, [])
    const value = await note(ctx.root).inputValue()
    if (value !== '')
      throw new Error(`重置后文本框应该是空的：${value}（${ctx.side}）`)
    await expectTransformRest(ctx)
  } },
  // 鼠标发送：不选原因、不写备注也可以发送。
  { name: 'click-send-mid', run: async (ctx) => {
    await ctx.click(send(ctx.root))
    await park(ctx)
  }, advance: 100, check: 'info' },
  { name: 'click-sent', run: async (ctx) => {
    await settle(ctx, 800)
    await expectTexts(ctx, 'Thanks, that helps', 'We read every note.')
    await expectActive(ctx, 'BODY')
  } },
  { name: 'click-reset', run: async (ctx) => {
    await ctx.click(again(ctx.root))
    await park(ctx)
    await settle(ctx, 800)
    await expectRadios(ctx, null, 2)
    await expectTexts(ctx, 'Was this page helpful?', 'Okay')
    await expectActive(ctx, 'BODY')
  } },
])
