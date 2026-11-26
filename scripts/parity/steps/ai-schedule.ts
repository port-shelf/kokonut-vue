import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示不会自己动：三个时间（Tue 选中，展开两条日历条），点一行选中它（旧的收起、新的展开），点 Book 后按钮变成转圈（900ms），
// 然后列表折成一行（事件名加 Video call），底栏变成 “Invite sent”，下方出现确认句。booked 是终点，不会回到选择。
// 演示里 onBook 不会抛错，所以错误分支（底栏 role=alert、时间列表回来）在演示里碰不到。

// upstreamCss：registry/a11y-adjustments.json 里 ai-schedule 的每一处改动，用同样的颜色套到上游上。
const ZINC_400 = 'oklch(70.5% 0.015 286.067)'
const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const RED_600 = 'oklch(57.7% 0.245 27.325)'
const BLUE_500 = 'oklch(62.3% 0.214 259.815)'
const BLUE_600 = 'oklch(54.6% 0.245 262.881)'
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const P = '.preview-surface'

export const options = defineStepOptions({
  box: { height: 560 },
  upstreamCss: [
    // 亮色：次要文字 zinc-500 / zinc-400 → zinc-600
    `${L} div.h-8.text-zinc-500 { color: ${ZINC_600} !important; }`,
    `${L} span.text-\\[11\\.5px\\].text-zinc-500 { color: ${ZINC_600} !important; }`,
    `${L} span.mt-0\\.5.block.text-zinc-500 { color: ${ZINC_600} !important; }`,
    `${L} span.tracking-wider.text-zinc-500 { color: ${ZINC_600} !important; }`,
    `${L} span.text-\\[10\\.5px\\].text-zinc-400, ${L} span.tabular-nums.text-zinc-400 { color: ${ZINC_600} !important; }`,
    // 暗色：车道标签和刻度 zinc-500 → zinc-400
    `${D} span.text-\\[10\\.5px\\].dark\\:text-zinc-500, ${D} span.tabular-nums.dark\\:text-zinc-500 { color: ${ZINC_400} !important; }`,
    // 选中的日期牌：red-500 → red-600
    `${P} span.tracking-wider.bg-red-500 { background-color: ${RED_600} !important; }`,
    // 聚焦环：Book 按钮（blue-500/50）和选项行（blue-500/40）→ 亮色 blue-600、暗色 blue-500
    `${L} button.focus-visible\\:ring-blue-500\\/50:focus-visible, ${L} label.has-\\[input\\:focus-visible\\]\\:ring-blue-500\\/40:has(input:focus-visible) { --tw-ring-color: ${BLUE_600} !important; }`,
    `${D} button.focus-visible\\:ring-blue-500\\/50:focus-visible, ${D} label.has-\\[input\\:focus-visible\\]\\:ring-blue-500\\/40:has(input:focus-visible) { --tw-ring-color: ${BLUE_500} !important; }`,
  ].join('\n'),
})

const row = (ctx: StepContext, text: string) => ctx.root.getByText(text, { exact: true })
const radio = (ctx: StepContext, name: RegExp) => ctx.root.getByRole('radio', { name })
const bookButton = (ctx: StepContext, day: string) => ctx.root.getByRole('button', { name: `Book ${day}`, exact: true })
const stateIs = (ctx: StepContext, state: string) => ctx.root.locator(`[data-state="${state}"]`)

// 进出场、模糊、高度都是有终点的动画：推进假时钟，结束有限动画，height 在假时钟下有时停在中途，所以多等真实时间。
async function settle(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 600)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(500)
  await advanceClock(ctx.page, 300)
}

async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

// 聚焦后按一下 Shift，focus-visible 才会出现。
async function focusVisible(ctx: StepContext, target: ReturnType<typeof bookButton>): Promise<void> {
  await park(ctx)
  await target.focus()
  await ctx.key('Shift')
  await settle(ctx)
}

async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 8000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

async function activeLabel(ctx: StepContext): Promise<string> {
  return ctx.page.evaluate(() => {
    const el = document.activeElement
    return el instanceof HTMLInputElement ? `radio:${el.value}` : (el?.textContent?.trim() || el?.tagName || '')
  })
}

async function expectActive(ctx: StepContext, text: string): Promise<void> {
  const value = await activeLabel(ctx)
  if (!value.includes(text))
    throw new Error(`焦点应该在 “${text}”，实际 “${value}”（${ctx.side}）`)
}

export default defineSteps([
  { name: 'rest', run: settle },
  // 悬停没选中的一行：浅底色。
  { name: 'hover-row', run: async (ctx) => {
    await ctx.hover(row(ctx, 'Wed · 14:30 – 15:00'))
    await settle(ctx)
  } },
  // 点 Wed：Tue 的日历条收起，Wed 的展开，日期牌变红，按钮变 Book Wed。
  { name: 'select-wed-mid', run: async (ctx) => {
    await ctx.click(row(ctx, 'Wed · 14:30 – 15:00'))
    await park(ctx)
    await advanceClock(ctx.page, 120)
  }, check: 'info' },
  { name: 'select-wed', run: async (ctx) => {
    await settle(ctx)
    await expectActive(ctx, 'radio:wed')
  } },
  // 键盘：方向键在同一组单选里移到 Thu。
  { name: 'key-select-thu', run: async (ctx) => {
    await ctx.key('ArrowDown')
    await settle(ctx)
    await expectActive(ctx, 'radio:thu')
  } },
  // 键盘聚焦在选中的单选上：行上有蓝色 ring。
  { name: 'focus-row', run: async (ctx) => {
    await park(ctx)
    await radio(ctx, /Thu/).focus()
    await ctx.key('Shift')
    await settle(ctx)
  } },
  { name: 'hover-book', run: async (ctx) => {
    await ctx.hover(bookButton(ctx, 'Thu'))
    await settle(ctx)
  } },
  { name: 'focus-book', run: ctx => focusVisible(ctx, bookButton(ctx, 'Thu')) },
  // 点 Book：按钮里的文字滑出、转圈滑入，选项锁住（fieldset disabled）。
  { name: 'book-click', run: async (ctx) => {
    await ctx.click(bookButton(ctx, 'Thu'))
    await park(ctx)
    await advanceClock(ctx.page, 300)
  }, check: 'info' },
  // 900ms 后预订完成：行折叠，别的行高度收到 0，底栏换成已发送，确认句淡入。
  { name: 'booked-mid', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await stateIs(ctx, 'booked').count()) > 0, 'data-state=booked')
    await advanceClock(ctx.page, 250)
  }, check: 'info' },
  { name: 'booked', run: async (ctx) => {
    await settle(ctx)
  } },
])
