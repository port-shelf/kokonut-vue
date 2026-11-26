import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示自己循环：空闲 1200ms → 录音 3400ms → 回看，500ms 后自动播放（约 3.4s 扫完）→ 900ms 后发送回到空闲 → 再来。
// 起点取录音开始的那一刻（主按钮变成 “Stop recording”）：假时钟在加载期间暂停，推进到这一刻对两边都是 t=0。
// 波形是 Math.random 加 rAF 时间戳的函数：alignRandom 让两边的随机序列对齐。
// 演示自动录的那一段，波形随页面时间差 1–2ms（上游懒挂载的真实时间每次不同）就整段重排（实测：偏移 300 与 302 相差 0.0% 对 1.7%），
// 所以演示驱动的波形帧用 info；点击驱动的录音从点击时刻起算，两边一致，用 strict。
// 模拟器里的音节相位用 rAF 时间戳的绝对值（sin(t * …)）：上游的演示懒挂载，录音开始时页面时间约 1500ms（每次差 1–2ms），我们一水合就挂载，约 1200ms。
// 所以在上游这一侧用 MutationObserver 记下主按钮变成 “Stop recording” 的页面时间；在我们这一侧（上游先跑），
// 按“挂载时的页面时间 + 1200ms”算出差值，把 performance.now 和 rAF 时间戳都加上这个差值，两边在录音开始时的页面时间完全一致。
let upstreamRecordingAt = 0
const FRAME_MS = 1000 / 60

export const options = defineStepOptions({
  syncStart: {
    ready: async ({ root, page, side }) => {
      if (side === 'upstream') {
        await page.evaluate(() => {
          const w = window as unknown as { __recAt?: number }
          if ('__recAt' in w)
            return
          w.__recAt = -1
          new MutationObserver((records) => {
            for (const record of records) {
              if ((record.target as Element).getAttribute('aria-label') === 'Stop recording' && w.__recAt === -1)
                w.__recAt = performance.now()
            }
          }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['aria-label'] })
        })
        const at = await page.evaluate(() => (window as unknown as { __recAt: number }).__recAt)
        if (at >= 0)
          upstreamRecordingAt = at
      }
      else {
        await page.evaluate((offset) => {
          const w = window as unknown as { __voiceShift?: boolean }
          if (w.__voiceShift)
            return
          w.__voiceShift = true
          const now = performance.now.bind(performance)
          performance.now = () => now() + offset
          const raf = window.requestAnimationFrame.bind(window)
          window.requestAnimationFrame = callback => raf(time => callback(time + offset))
        // 差值取整到帧：两边的 rAF 都在各自假时钟的 1000/60ms 网格上，时间戳要落在同一格才一样（实测：偏移 300 → 0.00%，302 → 1.7%）。
        }, Math.round((upstreamRecordingAt - ((await page.evaluate(() => performance.now())) + 1200)) / FRAME_MS) * FRAME_MS)
      }
      return (await root.locator('button[aria-label="Stop recording"]').count()) > 0
    },
  },
  alignRandom: { oursSkip: 2 },
  // upstreamCss：registry/a11y-adjustments.json 里 ai-voice 的每一处改动。
  upstreamCss: [
    'html:not(.dark) .preview-surface span.font-mono.text-black\\/30 { color: rgb(0 0 0 / 0.6) !important; }',
    'html.dark .preview-surface span.font-mono.dark\\:text-white\\/30 { color: rgb(255 255 255 / 0.5) !important; }',
    'html:not(.dark) .preview-surface button.focus-visible\\:ring-black\\/20:focus-visible { --tw-ring-color: rgb(0 0 0 / 0.5) !important; }',
    'html.dark .preview-surface button.dark\\:focus-visible\\:ring-white\\/30:focus-visible { --tw-ring-color: rgb(255 255 255 / 0.4) !important; }',
  ].join('\n'),
})

const main = (ctx: StepContext): Locator => ctx.root.locator('button').first()
const label = (ctx: StepContext, name: string): Locator => ctx.root.locator(`button[aria-label="${name}"]`)
const action = (ctx: StepContext, name: string): Locator => ctx.root.getByRole('button', { name, exact: true })

// 每次推进 50ms 直到条件成立：步骤跟着状态走，不靠累计的时间。
async function advanceUntil(ctx: StepContext, ready: () => Promise<boolean>, what: string, maxMs = 16_000): Promise<void> {
  for (let left = maxMs; !(await ready()); left -= 50) {
    if (left <= 0)
      throw new Error(`等不到 ${what}（${ctx.side}）`)
    await advanceClock(ctx.page, 50)
  }
}

async function untilLabel(ctx: StepContext, name: string): Promise<void> {
  await advanceUntil(ctx, async () => (await label(ctx, name).count()) > 0, name)
}

// 进出场和按钮图标的过渡是有终点的动画，先 finish；CSS 过渡走真实时间，再等一会儿。
// 空闲（1200ms）和回看（500ms 后自动播放）停留得很短，这两种状态里不推进假时钟（advance = 0），只等真实时间让 CSS 过渡走完。
async function settle(ctx: StepContext, advance = 300): Promise<void> {
  await finishAnimations(ctx.page)
  // 回看时波形的条按右到左错开过渡（最多 48 × 6ms + 500ms）。
  await ctx.page.waitForTimeout(900)
  if (advance > 0)
    await advanceClock(ctx.page, advance)
}

async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

function focusMain(advance = 300) {
  return async (ctx: StepContext): Promise<void> => {
    await park(ctx)
    await main(ctx).focus()
    await ctx.key('Shift')
    await settle(ctx, advance)
  }
}

async function expectFocus(ctx: StepContext, text: string): Promise<void> {
  const value = await ctx.page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim() ?? document.activeElement?.tagName)
  if (value !== text)
    throw new Error(`焦点应该在 ${text}，实际 ${value}（${ctx.side}）`)
}

export default defineSteps([
  // 录音刚开始：停止图标、红点、时间 00:00、“Listening...”，波形从静止滑进来。
  { name: 'recording-start', run: settle, check: 'info' },
  { name: 'hover-stop', run: async (ctx) => {
    await ctx.hover(main(ctx))
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'focus-stop', run: focusMain(), check: 'info' },
  // 录满 3400ms：停止，波形压成一整段，按钮变成播放，出现 Discard / Send。
  { name: 'review-paused', run: async (ctx) => {
    await park(ctx)
    await untilLabel(ctx, 'Play recording')
    await settle(ctx, 0)
  }, check: 'info' },
  { name: 'hover-play', run: async (ctx) => {
    await ctx.hover(main(ctx))
    await settle(ctx, 0)
  }, check: 'info' },
  // 500ms 后演示自动播放：暂停图标，已播放的部分更深。
  { name: 'playing-midway', run: async (ctx) => {
    await park(ctx)
    await untilLabel(ctx, 'Pause playback')
    await advanceClock(ctx.page, 1500)
  }, check: 'info' },
  // 播完：时间停在整段长度，图标回到播放。
  { name: 'played-done', run: async (ctx) => {
    await untilLabel(ctx, 'Play recording')
    await settle(ctx)
  }, check: 'info' },
  // 发送后回到空闲：麦克风图标、时间 00:00、波形沉回静止。
  { name: 'idle-after-send', run: async (ctx) => {
    await advanceUntil(ctx, async () => (await label(ctx, 'Start recording').count()) > 0, 'Start recording')
    await settle(ctx, 0)
  } },
  { name: 'hover-mic', run: async (ctx) => {
    await ctx.hover(main(ctx))
    await settle(ctx, 0)
  } },
  { name: 'focus-mic', run: focusMain(0) },
  // 点一下：演示结束，用户自己开始录音。
  { name: 'user-record', run: async (ctx) => {
    await ctx.click(main(ctx))
    await park(ctx)
    await advanceClock(ctx.page, 1500)
    await settle(ctx)
  }, check: 'info' },
  // 演示结束后不再自动停止：再等一段，仍在录音。
  { name: 'user-record-keeps-going', run: async (ctx) => {
    await advanceClock(ctx.page, 4000)
    await settle(ctx)
    await expectFocus(ctx, 'Stop recording')
  }, check: 'info' },
  { name: 'user-stop', run: async (ctx) => {
    await ctx.click(main(ctx))
    await park(ctx)
    await settle(ctx)
  } },
  { name: 'hover-discard', run: async (ctx) => {
    await ctx.hover(action(ctx, 'Discard'))
    await settle(ctx)
  } },
  { name: 'hover-send', run: async (ctx) => {
    await ctx.hover(action(ctx, 'Send'))
    await settle(ctx)
  } },
  { name: 'focus-send', run: async (ctx) => {
    await park(ctx)
    await action(ctx, 'Send').focus()
    await ctx.key('Shift')
    await settle(ctx)
  } },
  // 手动播放：点播放，扫过一段后点暂停。
  { name: 'user-play-midway', run: async (ctx) => {
    await ctx.click(main(ctx))
    await park(ctx)
    await advanceClock(ctx.page, 1000)
    await settle(ctx)
  }, check: 'info' },
  { name: 'user-pause', run: async (ctx) => {
    await ctx.click(main(ctx))
    await park(ctx)
    await settle(ctx)
  }, check: 'info' },
  // 再点播放，扫完整段：停在整段长度，图标回到播放。
  { name: 'user-played-done', run: async (ctx) => {
    await ctx.click(main(ctx))
    await park(ctx)
    await untilLabel(ctx, 'Pause playback')
    await untilLabel(ctx, 'Play recording')
    await settle(ctx)
  } },
  // 丢弃：回到空闲，焦点回到主按钮。
  { name: 'discard', run: async (ctx) => {
    await ctx.click(action(ctx, 'Discard'))
    await park(ctx)
    await settle(ctx)
    await expectFocus(ctx, 'Start recording')
  } },
  // 键盘：Enter 开始、Enter 停止、Send 发送。
  { name: 'key-record', run: async (ctx) => {
    await main(ctx).focus()
    await ctx.key('Enter')
    await advanceClock(ctx.page, 1200)
    await settle(ctx)
  }, check: 'info' },
  { name: 'key-stop', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx)
  } },
  { name: 'send', run: async (ctx) => {
    await action(ctx, 'Send').focus()
    await ctx.key('Enter')
    await settle(ctx)
    await expectFocus(ctx, 'Start recording')
  } },
])
