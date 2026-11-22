import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { ZINC_400, ZINC_500 } from '../upstream-css.ts'

// 相对时间（“Saved 25s ago”）靠 5 秒一次的 setInterval 和 Date.now()，起点是挂载的那一刻，所以用同步起点：
// 假时钟在导航前暂停，推进到演示水合完（上游的 DOM 节点上有 __reactFiber…，我们的文本框上有 Vue 挂事件时留下的 Symbol(_vei)）的那一刻，对两边都是 t=0。
// 水合后的 effect / onMounted 紧接着跑，Date.now() 在暂停的假时钟下是同一个值。
export const options = defineStepOptions({
  syncStart: {
    ready: async ({ root, side }) => {
      if (await root.locator('textarea').count() === 0)
        return false
      return root.locator('textarea').evaluateAll(
        (els, which) => els.some(el => which === 'upstream'
          ? Object.keys(el).some(key => key.startsWith('__reactFiber'))
          : Object.getOwnPropertySymbols(el).some(key => key.description === '_vei')),
        side,
      )
    },
  },
  // upstreamCss：把 a11y-adjustments.json 里记录的 save-status 对比度调整套到上游上：
  // 开关按钮的聚焦环（亮色 zinc-400/50 → zinc-500，暗色 → zinc-400），文本框占位文字（只有亮色 zinc-400 → zinc-500）。
  upstreamCss: `
    html:not(.dark) .preview-surface button[aria-pressed].focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_500} !important; }
    html.dark .preview-surface button[aria-pressed].focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: ${ZINC_400} !important; }
    html:not(.dark) .preview-surface textarea::placeholder { color: ${ZINC_500} !important; }
  `,
})

// 步骤在同一个页面上依次执行，状态会累积；时间都是假时钟，t=0 是挂载。
// 演示：一个文本框（24 个词）、状态胶囊、开关在线的按钮。停止输入 700ms 后保存，保存 650ms，绿色的 “Saved” 停 1600ms 再变成带相对时间的灰色。
// 离线时每次停下算一条待同步；回到在线后每条 380ms 逐个倒数，最后保存。
// 截图时 reducedMotion 是 reduce（motion 的位移、缩放不播），但进出场的透明度和 layout 仍是 motion 动画，静止步骤末尾 settle。

const toggleButton = (root: Locator): Locator => root.getByRole('button', { name: /^Go (?:offline|online)$/ })
const box = (root: Locator): Locator => root.getByRole('textbox')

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

async function expectPill({ root, side }: StepContext, expected: RegExp): Promise<void> {
  // 离场的那一层（胶囊的文字、滚动数字的旧数字）可能还留在 DOM 里，每处只取最后一层。
  const text = await root.getByRole('status').evaluate((pill) => {
    const clone = pill.cloneNode(true) as HTMLElement
    const layers = clone.querySelectorAll(':scope > span')
    layers.forEach((layer, i) => i < layers.length - 1 && layer.remove())
    clone.querySelectorAll('span.relative.inline-flex').forEach((roll) => {
      while (roll.children.length > 1)
        roll.firstElementChild?.remove()
    })
    return clone.textContent ?? ''
  })
  if (!expected.test(text.trim()))
    throw new Error(`状态胶囊应该匹配 ${expected}，实际 “${text.trim()}”（${side}）`)
}

// 聚焦文本框：用定位器，不用 Tab；光标放到最后。
async function focusBox(ctx: StepContext): Promise<void> {
  await park(ctx)
  await box(ctx.root).focus()
  await ctx.key('ControlOrMeta+ArrowDown')
  await ctx.key('End')
}

function advance(ms: number) {
  return async ({ page }: StepContext): Promise<void> => advanceClock(page, ms)
}

async function pressToggle(ctx: StepContext): Promise<void> {
  await ctx.click(toggleButton(ctx.root))
  await park(ctx)
}

// 键盘模式：先按一下 Shift，聚焦环才显示。
async function focusToggle(ctx: StepContext): Promise<void> {
  await park(ctx)
  await ctx.key('Shift')
  await toggleButton(ctx.root).focus()
}

export default defineSteps([
  { name: 'rest' },
  // 相对时间：5 秒一次的计时器更新 now。10 秒以内 “just now”，之后每 5 秒一档，满 60 秒换成分钟。
  { name: 'ago-5s', run: advance(5100) },
  // 文字一变，胶囊的宽度弹簧要走完，所以每档多等 500ms（时间线上仍是 10.6、25.6、65.6 秒）。
  { name: 'ago-10s', run: advance(5500) },
  { name: 'ago-25s', run: advance(15_000) },
  { name: 'ago-65s', run: advance(40_000) },
  // 开关按钮的悬停、按下底色。
  { name: 'hover-toggle', run: async (ctx) => {
    await ctx.hover(toggleButton(ctx.root))
    await settle(ctx)
  } },
  // 按住不放：按下的底色（zinc-200 / zinc-800）。
  { name: 'pressed-toggle', run: async (ctx) => {
    await ctx.down(toggleButton(ctx.root))
    await settle(ctx)
  } },
  // 指针移到别处再松开，不会点击，状态不变。
  { name: 'released-away', run: async (ctx) => {
    await park(ctx)
    await ctx.up()
    await settle(ctx)
    await expectPill(ctx, /^Saved 1m ago$/)
  } },
  // 输入：词数滚动，胶囊变成 Editing。
  { name: 'type-mid', run: async (ctx) => {
    await focusBox(ctx)
    await ctx.type(' Ok', 30)
    await expectActive(ctx, 'TEXTAREA:Launch notes')
  }, advance: 60, check: 'info' },
  { name: 'editing', run: async (ctx) => {
    await settle(ctx, 400)
    await expectPill(ctx, /^Editing$/)
  } },
  // 停手 700ms 后开始保存。（以最后一次按键为 0：editing 在 0.6 秒，saving-start 在 0.85 秒，saving 在 1.25 秒，保存 1.35 秒结束。）
  { name: 'saving-start', run: advance(250), check: 'info' },
  { name: 'saving', run: async (ctx) => {
    await settle(ctx, 300)
    await expectPill(ctx, /^Saving$/)
  } },
  // 保存完成：绿色的 Saved，对勾描出来。
  { name: 'saved-mid', run: advance(200), check: 'info' },
  { name: 'saved-fresh', run: async (ctx) => {
    await settle(ctx, 400)
    await expectPill(ctx, /^Saved$/)
  } },
  // 1.6 秒后落成灰色的相对时间。
  { name: 'saved-settled', run: async (ctx) => {
    await settle(ctx, 1500)
    await expectPill(ctx, /^Saved just now$/)
  } },
  { name: 'ago-after-save', run: async (ctx) => {
    await advanceClock(ctx.page, 12_500)
    await expectPill(ctx, /^Saved \d+s ago$/)
  } },
  // Cmd/Ctrl+S：不等停手，马上保存。
  { name: 'kbd-edit', run: async (ctx) => {
    await ctx.type('!', 30)
    await settle(ctx, 400)
    await expectPill(ctx, /^Editing$/)
  } },
  { name: 'cmd-s-saving', run: async (ctx) => {
    await ctx.key('ControlOrMeta+s')
    await settle(ctx, 300)
    await expectPill(ctx, /^Saving$/)
    await expectActive(ctx, 'TEXTAREA:Launch notes')
  } },
  // 保存从按键起 650ms，所以 cmd-s-saving 在 0.4 秒，cmd-s-saved 在 1.05 秒，绿色停到 2.25 秒。
  { name: 'cmd-s-saved', run: async (ctx) => {
    await settle(ctx, 550)
    await expectPill(ctx, /^Saved$/)
  } },
  // 不在 Editing 时 Cmd/Ctrl+S 什么也不做（也拦住了浏览器的保存）。
  { name: 'cmd-s-noop', run: async (ctx) => {
    await settle(ctx, 1800)
    await ctx.key('ControlOrMeta+s')
    await settle(ctx, 300)
    await expectPill(ctx, /^Saved just now$/)
  } },
  // 离线：图标、胶囊、底栏一起换。
  { name: 'offline-start', run: pressToggle, advance: 80, check: 'info' },
  { name: 'offline', run: async (ctx) => {
    await settle(ctx)
    await expectPill(ctx, /^Offline$/)
    await expectActive(ctx, 'BUTTON:Go online')
  } },
  { name: 'kbd-focus-toggle-offline', run: async (ctx) => {
    await focusToggle(ctx)
    await settle(ctx, 200)
    await expectActive(ctx, 'BUTTON:Go online')
  } },
  // 离线时输入：胶囊保持 Offline，停手 700ms 后记一条待同步。
  { name: 'offline-typing', run: async (ctx) => {
    await focusBox(ctx)
    await ctx.type(' A', 30)
    await settle(ctx, 200)
    await expectPill(ctx, /^Offline$/)
  } },
  { name: 'queued-1', run: async (ctx) => {
    await settle(ctx, 700)
    await expectPill(ctx, /^1 to sync$/)
  } },
  { name: 'queued-2-mid', run: async (ctx) => {
    await ctx.type('B', 30)
    await advanceClock(ctx.page, 800)
  }, advance: 60, check: 'info' },
  { name: 'queued-2', run: async (ctx) => {
    await settle(ctx, 400)
    await expectPill(ctx, /^2 to sync$/)
  } },
  // 回到在线：每条 380ms 倒数，然后保存。
  { name: 'online-start', run: pressToggle, advance: 100, check: 'info' },
  { name: 'syncing-2', run: async (ctx) => {
    await settle(ctx, 100)
    await expectPill(ctx, /^Syncing 2$/)
  } },
  // 倒数 2 → 1 是往下滚的数字：假时钟下我们这边的新数字停在起点（translateY(-70%)，被 overflow-hidden 裁掉，看不到），
  // 上游画出了 1。真实时钟下实测我们的 1 滚到 transform: none、opacity: 1（实验脚本，每 100–300ms 取样），
  // 属于指南里 motion-dom 14 的 scheduleRender 工具限制，所以用 info，不为它改组件。
  { name: 'syncing-1', run: async (ctx) => {
    await settle(ctx, 150)
    await expectPill(ctx, /^Syncing 1$/)
  }, check: 'info' },
  // 以点击为 0：syncing 2 在 0.3 秒，syncing 1 在 0.55 秒（0.38 秒起），保存 0.76 到 1.41 秒，绿色停到 3.01 秒。
  { name: 'sync-saving', run: async (ctx) => {
    await settle(ctx, 550)
    await expectPill(ctx, /^Saving$/)
  } },
  { name: 'sync-saved', run: async (ctx) => {
    await settle(ctx, 600)
    await expectPill(ctx, /^Saved$/)
  } },
  { name: 'sync-settled', run: async (ctx) => {
    await settle(ctx, 1800)
    await expectPill(ctx, /^Saved just now$/)
  } },
  // 离线又马上回来：没有待同步的，直接是灰色的 Saved just now。
  { name: 'offline-roundtrip', run: async (ctx) => {
    await pressToggle(ctx)
    await settle(ctx, 400)
    await expectPill(ctx, /^Offline$/)
    await pressToggle(ctx)
    await settle(ctx, 400)
    await expectPill(ctx, /^Saved just now$/)
  } },
  // 全选删掉：词数往下滚到 0，占位文字出现。
  { name: 'clear-text', run: async (ctx) => {
    await focusBox(ctx)
    await ctx.key('ControlOrMeta+a')
    await ctx.key('Backspace')
    await settle(ctx, 400)
    await expectPill(ctx, /^Editing$/)
    await expectActive(ctx, 'TEXTAREA:Launch notes')
  } },
  { name: 'cleared-saved', run: async (ctx) => {
    await settle(ctx, 3500)
    await expectPill(ctx, /^Saved just now$/)
  } },
  // 再写几个词：往上滚。
  { name: 'retype', run: async (ctx) => {
    await ctx.type('Hi there', 20)
    await settle(ctx, 400)
  } },
  { name: 'retyped-saved', run: async (ctx) => {
    await settle(ctx, 3500)
    await expectPill(ctx, /^Saved just now$/)
  } },
  // 键盘：空格切换离线，焦点留在按钮上（按钮没被换掉，只换里面的图标）。
  { name: 'kbd-space-offline', run: async (ctx) => {
    await focusToggle(ctx)
    await ctx.key('Space')
    await settle(ctx, 400)
    await expectPill(ctx, /^Offline$/)
    await expectActive(ctx, 'BUTTON:Go online')
  } },
  { name: 'kbd-enter-online', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx, 400)
    await expectPill(ctx, /^Saved just now$/)
    await expectActive(ctx, 'BUTTON:Go offline')
  } },
])
