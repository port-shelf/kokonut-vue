import type { Locator, Page } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'
import { LIGHT_FOCUS_RING_500, ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 演示是一张完整的卡片（页头 + 288px 转写区 + 底部播放栏），比默认的 400px 容器高；
// upstreamCss：把 a11y-adjustments.json 里记录的 4 处调整套到上游上，比较只看这些有意改动以外的部分：
//   1. 未读词的颜色（亮 zinc-400 → 500，暗 zinc-500 → 400）；
//   2. 时间戳按钮静止时的颜色（同上；悬停色不动，所以排除 :hover）；
//   3. 各处聚焦环亮色 zinc-400 → 500（LIGHT_FOCUS_RING_500，暗色本来就是 zinc-400）；
//   4. “Back to now” 按钮暗色下的聚焦环 zinc-400 → 500（环贴着 zinc-100 的填充）。
export const options = defineStepOptions({
  box: { height: 420 },
  upstreamCss: `
    ${LIGHT_FOCUS_RING_500}
    html:not(.dark) .preview-surface [data-index].text-zinc-400 { color: ${ZINC_500} !important; }
    html.dark .preview-surface [data-index].dark\\:text-zinc-500 { color: ${ZINC_400} !important; }
    html:not(.dark) .preview-surface button.text-zinc-400.tabular-nums:not(:hover) { color: ${ZINC_500} !important; }
    html.dark .preview-surface button.dark\\:text-zinc-500.tabular-nums:not(:hover) { color: ${ZINC_400} !important; }
    html.dark .preview-surface .-translate-x-1\\/2.focus-visible\\:ring-zinc-400:focus-visible { --tw-ring-color: ${ZINC_500} !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态累积。
// 播放用 rAF（假时钟），默认速度 1 时 advanceClock(N) 就是 N 毫秒的播放时间。
// 自动跟随的 scrollTo 是 smooth，走真实时间；颜色、高亮块的过渡也走真实时间，所以每个操作之后都真实等一会儿再截图。
// 默认转写：总长 46 秒，六段，时间戳 0:00（第一段 0.6 秒开始，显示 0:00）、0:07、0:18、0:22、0:35、0:38。

const speedButton = (root: Locator): Locator => root.getByRole('button', { name: /^Playback speed/ })
const playButton = (root: Locator): Locator => root.getByRole('button', { name: /^(Play|Pause)$/ })
const seekBar = (root: Locator): Locator => root.getByRole('slider', { name: 'Seek', exact: true })
const region = (root: Locator): Locator => root.getByRole('region', { name: 'Transcript', exact: true })
const backButton = (root: Locator): Locator => root.getByRole('button', { name: 'Back to now', exact: true })
const playFrom = (root: Locator, n: number): Locator => root.getByRole('button', { name: /^Play from / }).nth(n)

async function pause(page: Page, ms = 700): Promise<void> {
  await page.waitForTimeout(ms)
}

// 鼠标移到演示里的空白处（容器左上角内侧）。
async function park({ page, root }: StepContext): Promise<void> {
  const box = await root.boundingBox()
  if (!box)
    throw new Error('找不到演示容器')
  await page.mouse.move(box.x + 8, box.y + 8)
}

// 断言焦点落在哪个控件上，两边都要一致。
async function expectFocus(page: Page, label: string): Promise<void> {
  const actual = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim() ?? document.activeElement?.tagName)
  if (actual !== label)
    throw new Error(`焦点应在 “${label}”，实际在 “${actual}”`)
}

// 点击之后：鼠标移开、等真实时间让过渡和平滑滚动结束。
async function settle(ctx: StepContext, ms = 900): Promise<void> {
  await park(ctx)
  await pause(ctx.page, ms)
}

// 点击播放 / 暂停，假时钟走 ms 毫秒（0 就不走），再等真实时间。
function togglePlay(ms: number) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.click(playButton(ctx.root))
    if (ms > 0)
      await advanceClock(ctx.page, ms)
    await settle(ctx)
  }
}

function clickSpeed(times: number) {
  return async (ctx: StepContext): Promise<void> => {
    for (let i = 0; i < times; i++)
      await ctx.click(speedButton(ctx.root))
    await settle(ctx, 400)
  }
}

function focusSeek() {
  return async (ctx: StepContext): Promise<void> => {
    await park(ctx)
    const target = seekBar(ctx.root)
    await target.waitFor()
    await target.focus()
    await expectFocus(ctx.page, 'Seek')
    await pause(ctx.page, 400)
  }
}

function pressSeek(keyName: string, label = 'Seek') {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.key(keyName)
    await expectFocus(ctx.page, label)
    await pause(ctx.page)
  }
}

// 按键后推进假时钟，再按一次键（用于空格播放 / 暂停）。
function spacePlay(ms: number) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.key(' ')
    await expectFocus(ctx.page, 'Seek')
    if (ms > 0)
      await advanceClock(ctx.page, ms)
    await pause(ctx.page)
  }
}

// 把鼠标放到转写区中间，滚轮滚 dy（触发 onWheel：不再自动跟随），等平滑滚动结束。
function wheelRegion(dy: number) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await region(root).boundingBox()
    if (!box)
      throw new Error('找不到转写区')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.wheel(0, dy)
    await pause(page, 1000)
  }
}

function clickPlayFrom(n: number) {
  return async (ctx: StepContext): Promise<void> => {
    const target = playFrom(ctx.root, n)
    await target.scrollIntoViewIfNeeded()
    await ctx.click(target)
    await settle(ctx, 1200)
  }
}

export default defineSteps([
  { name: 'rest', run: async ({ page }) => { await pause(page, 500) } },
  { name: 'hover-speed', run: ({ root, hover }) => hover(speedButton(root)) },
  { name: 'hover-timestamp', run: ({ root, hover }) => hover(playFrom(root, 1)) },
  // 速度：1 → 1.5 → 2 → 回到 1。
  { name: 'speed-1.5x', run: clickSpeed(1) },
  { name: 'speed-2x', run: clickSpeed(1) },
  { name: 'speed-1x-again', run: clickSpeed(1) },
  // 播放 5 秒：激活词和自动跟随的滚动；暂停；接着播 5 秒再暂停（第二段，滚动再走一次）。
  { name: 'play-5s', run: togglePlay(5000) },
  { name: 'pause-5s', run: togglePlay(0) },
  { name: 'play-resume-10s', run: togglePlay(5000) },
  { name: 'pause-10s', run: togglePlay(0) },
  // 2 倍速播放 3 秒（上一步停在约 10 秒，现在约 16 秒）。
  { name: 'speed-2x-set', run: clickSpeed(2) },
  { name: 'play-2x-3s', run: togglePlay(3000) },
  { name: 'pause-2x', run: togglePlay(0) },
  // 1.5 倍速。
  { name: 'speed-1.5x-set', run: clickSpeed(2) },
  { name: 'play-1.5x-4s', run: togglePlay(4000) },
  { name: 'pause-1.5x', run: togglePlay(0) },
  { name: 'speed-1x-set', run: clickSpeed(2) },
  // 点某一段的 “Play from”：跳到那一段开头并重新跟随。
  { name: 'play-from-segment-4', run: clickPlayFrom(3) },
  { name: 'play-from-segment-2', run: clickPlayFrom(1) },
  // 点整段文字里的某个词（鼠标点词跳到那个词）。
  { name: 'click-word', run: async (ctx) => {
    const word = ctx.root.locator('[data-index="40"]')
    await word.scrollIntoViewIfNeeded()
    await ctx.click(word)
    await settle(ctx, 1200)
  } },
  // 键盘：进度条上的每个键。
  { name: 'seek-focus', run: focusSeek() },
  { name: 'seek-key-right', run: pressSeek('ArrowRight') },
  { name: 'seek-key-up', run: pressSeek('ArrowUp') },
  { name: 'seek-key-left', run: pressSeek('ArrowLeft') },
  { name: 'seek-key-down', run: pressSeek('ArrowDown') },
  { name: 'seek-key-end', run: pressSeek('End') },
  { name: 'seek-key-home', run: pressSeek('Home') },
  { name: 'seek-key-right-from-home', run: pressSeek('ArrowRight') },
  // 空格播放 4 秒再按一次暂停。
  { name: 'seek-key-space-play', run: spacePlay(4000) },
  { name: 'seek-key-space-pause', run: spacePlay(0) },
  // 指针：点一下和拖动（setPointerCapture 之后 pointermove 才会跳）。
  { name: 'seek-click', run: async (ctx) => {
    await ctx.click(seekBar(ctx.root))
    await settle(ctx, 1200)
  } },
  { name: 'seek-drag', run: async (ctx) => {
    await ctx.drag(seekBar(ctx.root), 90, 0, { frames: 6, frameMs: 16 })
    await settle(ctx, 1200)
  } },
  // 播到结尾：自动停下，按钮回到 Play；再点 Play 从头开始。
  { name: 'seek-near-end', run: async (ctx) => {
    await focusSeek()(ctx)
    await ctx.key('End')
    await ctx.key('ArrowLeft')
    await expectFocus(ctx.page, 'Seek')
    await pause(ctx.page, 1200)
  } },
  { name: 'play-to-end', run: togglePlay(6000) },
  { name: 'play-after-end-restarts', run: togglePlay(2000) },
  { name: 'pause-after-restart', run: togglePlay(0) },
  // 往回走开：先跳到第二段，播放中用滚轮向下滚，被读到的词在视野上方，按钮显示 ArrowUp。
  { name: 'before-scroll-away', run: async (ctx) => {
    await clickPlayFrom(1)(ctx)
    await togglePlay(1500)(ctx)
  } },
  { name: 'scroll-away-down', run: wheelRegion(400) },
  { name: 'playing-while-away', run: async (ctx) => {
    await advanceClock(ctx.page, 1500)
    await pause(ctx.page, 1000)
  } },
  // 键盘点回到当前词：聚焦按钮、回车；按钮不再可用（tabindex -1），焦点仍留在它上面。
  { name: 'back-to-now-focus', run: async (ctx) => {
    await park(ctx)
    await backButton(ctx.root).focus()
    await expectFocus(ctx.page, 'Back to now')
    await pause(ctx.page, 400)
  } },
  { name: 'back-to-now-enter', run: async (ctx) => {
    await ctx.key('Enter')
    await expectFocus(ctx.page, 'Back to now')
    await pause(ctx.page, 1200)
  } },
  { name: 'pause-after-back', run: togglePlay(0) },
  // 向上滚：被读到的词在视野下方，按钮显示 ArrowDown。先跳到较后的一段。
  { name: 'before-scroll-up', run: clickPlayFrom(4) },
  { name: 'scroll-away-up', run: wheelRegion(-600) },
  { name: 'back-to-now-click', run: async (ctx) => {
    await ctx.click(backButton(ctx.root))
    await expectFocus(ctx.page, 'Back to now')
    await settle(ctx, 1200)
  } },
])
