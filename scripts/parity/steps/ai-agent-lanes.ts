import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示自己播放（不循环）：首次进入视口 500ms 后开始，播放头走 13.6s：
// 0–1.4 lead 思考；1.6 起三个子 agent 并行（Flights、Venues、Weather），Weather 5.4 收工、Flights 6.8、Venues 9.6；
// 9.6–10.4 lead 等汇报；10.4–13.6 lead 写答案（逐字打出）；13.6 变成 “Done in 13.6s”，播放键变成 Replay。
// 起点取状态行第一次变化（“Ready” 之外）；播放头在运行中每帧都在动，运行帧用 info；
// 暂停之后的状态（含用键盘拖动进度条到确定的时刻）和播完的状态用 strict。
// 播放键、进度条的键盘聚焦、条的聚焦、泳道标签都在暂停状态下比较，这样播放头位置两边一致。
// 上游的 rAF 循环用 nowRef（渲染后才更新）算时间，假时钟下 React 的渲染比帧晚，上游的时间比我们走得慢：
// 所以步骤全都跟着状态走（advanceUntil），不累计固定时间。
const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'

export const options = defineStepOptions({
  box: { height: 600 },
  // upstreamCss：registry/a11y-adjustments.json 里 ai-agent-lanes 的每一处改动，用同样的颜色套到上游上。
  upstreamCss: [
    // 进度条的刻度（亮色 zinc-400 → zinc-500，暗色 zinc-500 → zinc-400）
    `${L} div.h-4.text-zinc-400 { color: ${ZINC_500} !important; }`,
    `${D} div.h-4.dark\\:text-zinc-500 { color: ${ZINC_400} !important; }`,
    // 记录里的 “Not started yet”
    `${L} li.text-\\[12px\\].text-zinc-400 { color: ${ZINC_500} !important; }`,
    `${D} li.text-\\[12px\\].dark\\:text-zinc-500 { color: ${ZINC_400} !important; }`,
    // 记录里的工具名（Search、Read……）
    `${L} span.w-14.text-zinc-400 { color: ${ZINC_500} !important; }`,
    `${D} span.w-14.dark\\:text-zinc-500 { color: ${ZINC_400} !important; }`,
    // 记录里 “→ 结果”
    `${L} span.min-w-0 > span.text-zinc-400 { color: ${ZINC_500} !important; }`,
    `${D} span.min-w-0 > span.dark\\:text-zinc-500 { color: ${ZINC_400} !important; }`,
    // 聚焦环：播放键（亮色 zinc-900/30 → zinc-500，暗色 white/15 的底色环盖过聚焦色 → zinc-400）
    `${L} button.size-8:focus-visible { --tw-ring-color: ${ZINC_500} !important; }`,
    `${D} button.size-8:focus-visible { --tw-ring-color: ${ZINC_400} !important; }`,
    // 聚焦环：泳道标签（亮色 zinc-900/30 → zinc-500，暗色 white/30 → zinc-400）
    `${L} button.h-7:focus-visible { --tw-ring-color: ${ZINC_500} !important; }`,
    `${D} button.h-7:focus-visible { --tw-ring-color: ${ZINC_400} !important; }`,
    // 聚焦环：条（亮色 zinc-900/40 → zinc-500，暗色 white/40 已有 3.8:1 不改）
    `${L} button.h-4:focus-visible { --tw-ring-color: ${ZINC_500} !important; }`,
    // 聚焦环：进度条的旋钮（亮色 zinc-900/30 → zinc-500，暗色 white/40 已有 3.8:1 不改）
    `${L} input.peer:focus-visible ~ span { --tw-ring-color: ${ZINC_500} !important; }`,
  ].join('\n'),
  syncStart: {
    ready: async ({ root }) => {
      const header = await root.locator('header p').count()
      return header > 0 && await root.locator('header p:text-is("Ready")').count() === 0
    },
  },
})

const header = (ctx: StepContext): Locator => ctx.root.locator('header p').first()
const play = (ctx: StepContext): Locator => ctx.root.getByRole('button', { name: /^(?:Play|Pause|Replay run)$/ })
const lane = (ctx: StepContext, name: string): Locator => ctx.root.getByRole('button', { name, exact: true })
const bar = (ctx: StepContext, name: string): Locator => ctx.root.getByRole('button', { name, exact: true })
const slider = (ctx: StepContext): Locator => ctx.root.getByRole('slider', { name: 'Run time' })

const SEARCH_FLIGHTS = 'Search: Direct flights from 11 offices'
const READ_ROUTES = 'Read: airline route maps'
const WRITE = 'Write: Write the answer'

async function statusText(ctx: StepContext): Promise<string> {
  return ((await header(ctx).textContent()) ?? '').trim()
}

async function timeOf(ctx: StepContext): Promise<number> {
  const match = /(\d+\.\d)s/.exec(await statusText(ctx))
  return match ? Number(match[1]) : 0
}

// 每次推进 50ms 直到条件成立：步骤跟着状态走，不靠累计的时间。
async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 60_000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

const untilText = (ctx: StepContext, text: string) => advanceUntil(ctx, async () => (await statusText(ctx)).includes(text), text)
const untilTime = (ctx: StepContext, seconds: number) => advanceUntil(ctx, async () => await timeOf(ctx) >= seconds, `${seconds}s`)

// 播放头、记录、输出的文字都是 JS 状态；悬停提示的进出场是 motion 动画；按钮图标的切换是 CSS 过渡（走真实时间）。
async function settle(ctx: StepContext): Promise<void> {
  await advanceClock(ctx.page, 600)
  await finishAnimations(ctx.page)
  await ctx.page.waitForTimeout(400)
  await advanceClock(ctx.page, 100)
}

async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

async function blur(ctx: StepContext): Promise<void> {
  await ctx.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}

// 聚焦后按一下 Shift，focus-visible 才会出现。
async function focusVisible(ctx: StepContext, target: Locator): Promise<void> {
  await park(ctx)
  await target.focus()
  await ctx.key('Shift')
  await settle(ctx)
}

async function expectActive(ctx: StepContext, expected: string): Promise<void> {
  const value = await ctx.page.evaluate(() => {
    const el = document.activeElement
    return el?.getAttribute('aria-label') ?? el?.textContent?.trim() ?? el?.tagName ?? 'null'
  })
  if (value !== expected)
    throw new Error(`焦点应该在 ${expected}，实际 ${value}（${ctx.side}）`)
}

async function expectLabel(ctx: StepContext, expected: string): Promise<void> {
  const value = await play(ctx).getAttribute('aria-label')
  if (value !== expected)
    throw new Error(`播放键应该是 ${expected}，实际 ${value}（${ctx.side}）`)
}

// 把进度条拖到确定的时刻：键盘聚焦滑块，Home 回到 0，再按 ArrowRight（每下 0.1s）。拖动进度条会暂停播放。
async function scrubTo(ctx: StepContext, seconds: number): Promise<void> {
  await slider(ctx).focus()
  await ctx.key('Home')
  for (let i = 0; i < Math.round(seconds * 10); i++)
    await ctx.key('ArrowRight')
  await blur(ctx)
  await park(ctx)
  await settle(ctx)
}

const scrub = (seconds: number) => async (ctx: StepContext): Promise<void> => scrubTo(ctx, seconds)

export default defineSteps([
  // 播放中的帧：播放头在动，两边差一两帧，info。
  { name: 'running-lead', run: async (ctx) => {
    await untilText(ctx, 'Lead agent')
  }, check: 'info' },
  { name: 'running-agents', run: async (ctx) => {
    await untilText(ctx, 'working')
    await untilTime(ctx, 3)
  }, check: 'info' },
  { name: 'hover-pause-running', run: async (ctx) => {
    await ctx.hover(play(ctx))
    await advanceClock(ctx.page, 100)
    await finishAnimations(ctx.page)
  }, check: 'info' },
  // 暂停：点 Pause，播放头停住，图标换成 Play，指针还在按钮上。
  { name: 'paused-mid-run', run: async (ctx) => {
    await ctx.click(play(ctx))
    await settle(ctx)
    await expectLabel(ctx, 'Play')
  }, check: 'info' },
  { name: 'paused-off', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
  }, check: 'info' },
  // 往回拖到确定的时刻之后，暂停状态的各个阶段都能严格比较。
  { name: 'scrub-lead-thinking', run: scrub(0.5) },
  { name: 'scrub-agents-working', run: scrub(2.5) },
  { name: 'scrub-agents-finishing', run: scrub(5.0) },
  { name: 'scrub-lead-waiting', run: scrub(10.0) },
  { name: 'scrub-lead-writing', run: scrub(12.0) },
  { name: 'scrub-start', run: scrub(0) },
  // 播放键：悬停、聚焦（暂停状态，图标是 Play）。
  { name: 'hover-play', run: async (ctx) => {
    await scrubTo(ctx, 5.0)
    await ctx.hover(play(ctx))
    await settle(ctx)
  } },
  { name: 'focus-play', run: async (ctx) => {
    await focusVisible(ctx, play(ctx))
    await expectActive(ctx, 'Play')
  } },
  // 进度条：键盘聚焦（滑块的环画在旋钮上）。
  { name: 'focus-scrubber', run: async (ctx) => {
    await blur(ctx)
    await slider(ctx).focus()
    await ctx.key('Shift')
    await settle(ctx)
    await expectActive(ctx, 'Run time')
  } },
  // 泳道标签：悬停、聚焦、点击切换记录。
  { name: 'hover-lane-venues', run: async (ctx) => {
    await blur(ctx)
    await ctx.hover(lane(ctx, 'Venues'))
    await settle(ctx)
  } },
  { name: 'focus-lane-venues', run: async (ctx) => {
    await focusVisible(ctx, lane(ctx, 'Venues'))
    await expectActive(ctx, 'Venues')
  } },
  { name: 'select-lane-flights', run: async (ctx) => {
    await blur(ctx)
    await ctx.click(lane(ctx, 'Flights'))
    await park(ctx)
    await settle(ctx)
  } },
  { name: 'select-lane-weather', run: async (ctx) => {
    await ctx.click(lane(ctx, 'Weather'))
    await park(ctx)
    await settle(ctx)
  } },
  { name: 'select-lane-lead', run: async (ctx) => {
    await ctx.click(lane(ctx, 'Lead'))
    await park(ctx)
    await settle(ctx)
  } },
  // 条：悬停显示提示（没跑完显示 “Waiting for results…”，跑完显示结果）。
  { name: 'hover-bar-running', run: async (ctx) => {
    await scrubTo(ctx, 2.5)
    await ctx.hover(bar(ctx, SEARCH_FLIGHTS))
    await settle(ctx)
  } },
  { name: 'hover-bar-done', run: async (ctx) => {
    await scrubTo(ctx, 5.0)
    await ctx.hover(bar(ctx, SEARCH_FLIGHTS))
    await settle(ctx)
  } },
  { name: 'hover-bar-right', run: async (ctx) => {
    await scrubTo(ctx, 12.0)
    await ctx.hover(bar(ctx, WRITE))
    await settle(ctx)
  } },
  { name: 'hover-bar-off', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
  } },
  { name: 'focus-bar', run: async (ctx) => {
    await scrubTo(ctx, 5.0)
    await focusVisible(ctx, bar(ctx, READ_ROUTES))
    await expectActive(ctx, READ_ROUTES)
  } },
  { name: 'click-bar-selects-lane', run: async (ctx) => {
    await blur(ctx)
    await ctx.click(bar(ctx, READ_ROUTES))
    await park(ctx)
    await blur(ctx)
    await settle(ctx)
  } },
  // 暂停之后继续播放，一直播到答案在打字。
  { name: 'resume', run: async (ctx) => {
    await scrubTo(ctx, 9.0)
    await ctx.click(play(ctx))
    await park(ctx)
    await untilTime(ctx, 9.5)
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'running-lead-waiting', run: async (ctx) => {
    await untilTime(ctx, 10.0)
  }, check: 'info' },
  { name: 'running-lead-writing', run: async (ctx) => {
    await untilTime(ctx, 11.5)
  }, check: 'info' },
  // 播完：状态行 “Done in 13.6s”，播放键换成 Replay，每个子 agent 标签打勾，记录是完整的答案。
  { name: 'done', run: async (ctx) => {
    await untilText(ctx, 'Done in')
    await settle(ctx)
    await expectLabel(ctx, 'Replay run')
  } },
  { name: 'hover-replay', run: async (ctx) => {
    await ctx.hover(play(ctx))
    await settle(ctx)
  } },
  { name: 'focus-replay', run: async (ctx) => {
    await focusVisible(ctx, play(ctx))
    await expectActive(ctx, 'Replay run')
  } },
  { name: 'done-select-lane', run: async (ctx) => {
    await blur(ctx)
    await ctx.click(lane(ctx, 'Venues'))
    await park(ctx)
    await settle(ctx)
  } },
  // 重放：回到 0 重新播，运行中是 info；暂停后的状态 strict。
  { name: 'replay-start', run: async (ctx) => {
    await ctx.click(lane(ctx, 'Lead'))
    await ctx.click(play(ctx))
    await untilText(ctx, 'Lead agent')
  }, check: 'info' },
  { name: 'replay-paused', run: async (ctx) => {
    await untilTime(ctx, 1.0)
    await ctx.click(play(ctx))
    await park(ctx)
    await settle(ctx)
    await expectLabel(ctx, 'Play')
  }, check: 'info' },
  { name: 'replay-scrub-start', run: scrub(0) },
])
