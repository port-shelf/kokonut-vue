import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

const L = 'html:not(.dark) .preview-surface'
const D = 'html.dark .preview-surface'
const ZINC_400 = 'oklch(70.5% 0.015 286.067)'
const ZINC_500 = 'oklch(55.2% 0.016 285.938)'
const ZINC_600 = 'oklch(44.2% 0.017 285.786)'
const ZINC_50 = 'oklch(98.5% 0 0)'
const ZINC_900 = 'oklch(21% 0.006 285.885)'
const color = (selector: string, value: string): string => `${selector} { color: ${value} !important; }`
const shadowRing = (selector: string, value: string): string => `${selector}:focus-visible { box-shadow: 0 0 0 2px ${value} !important; }`
// Send 自带的高光和投影。
const FILLED = 'inset 0 1px 0 rgb(255 255 255 / 0.14), 0 1px 2px rgb(0 0 0 / 0.16)'
const sendRing = (selector: string, ring: string, gap: string): string => `${selector}:focus-visible { box-shadow: 0 0 0 2px ${gap}, 0 0 0 4px ${ring}, ${FILLED} !important; }`

// 演示：输入框里预填一段带敏感信息的文字（人名、邮箱、电话、银行卡、密钥），下面一排占位符芯片（PERSON_1、EMAIL_1、PHONE_1、CARD_1、SECRET_1）。
// 点芯片 = 这一项照原样发送（划掉，文字里的高亮变成虚线下划线）；密钥的芯片带锁，点不动。
// 发送（Enter 或按钮）：用户气泡里是被替换的占位符，助手的回复一个词一个词写出来（每 38ms），写的时候占位符是芯片，写完 420ms 后换回真实值（密钥除外，始终是芯片）。
// 页头的 “You see / Model sees” 切换：Model sees 时所有真实值都显示成占位符。
// 演示的 respond 是同步的，所以流式 / 出错 / 中止走不到（中止只在卸载时发生）。发送不可逆，但页面可以一直往下发，不需要 fresh。

export const options = defineStepOptions({
  // 卡片：页头 + 256px 的对话区 + 输入区（随文字增高），约 520px，发过两条消息后文字更多，取 640。
  box: { height: 640 },
  // upstreamCss：registry/a11y-adjustments.json 里 ai-redact 的每一处改动，用同样的颜色套到上游上。
  upstreamCss: [
    // 空对话区的说明、页脚提示、“Nothing to mask”：亮色 zinc-400 → 500，暗色 zinc-500 → 400
    color(`${L} p.pt-16.text-zinc-400`, ZINC_500),
    color(`${D} p.pt-16.dark\\:text-zinc-500`, ZINC_400),
    color(`${L} p[aria-live].text-zinc-400`, ZINC_500),
    color(`${D} p[aria-live].dark\\:text-zinc-500`, ZINC_400),
    color(`${L} span.px-1.text-zinc-400`, ZINC_500),
    color(`${D} span.px-1.dark\\:text-zinc-500`, ZINC_400),
    // 输入框的占位文字
    `${L} textarea::placeholder { color: ${ZINC_500} !important; }`,
    `${D} textarea::placeholder { color: ${ZINC_400} !important; }`,
    // 照原样发送的（划掉的）芯片：亮色 zinc-400 → 500（按下时 600），暗色 zinc-500 → 400
    color(`${L} button[aria-pressed="false"].text-zinc-400:not(:hover):not(:active)`, ZINC_500),
    color(`${L} button[aria-pressed="false"].text-zinc-400:active`, ZINC_600),
    color(`${D} button[aria-pressed="false"].dark\\:text-zinc-500:not(:hover)`, ZINC_400),
    // 页头切换里没选中的一项：亮色 zinc-500 → 600
    color(`${L} header button.text-zinc-500:not(:hover)`, ZINC_600),
    // 聚焦环：上游的芯片、页头切换、Send 都没有聚焦指示（全局 button { outline: none }），我们补 2px 环
    shadowRing(`${L} button.font-mono`, ZINC_500),
    shadowRing(`${D} button.font-mono`, ZINC_400),
    shadowRing(`${L} header button`, ZINC_500),
    shadowRing(`${D} header button`, ZINC_400),
    // Send 自带高光和投影，环外还有 2px 的间隔（亮色 zinc-50，暗色 zinc-900）
    sendRing(`${L} button[aria-label="Send"]`, ZINC_500, ZINC_50),
    sendRing(`${D} button[aria-label="Send"]`, ZINC_400, ZINC_900),
  ].join('\n'),
})

const chip = (ctx: StepContext, token: string): Locator => ctx.root.locator('button[aria-pressed]', { hasText: token })
const view = (ctx: StepContext, name: string): Locator => ctx.root.getByRole('button', { name, exact: true })
const send = (ctx: StepContext): Locator => ctx.root.getByRole('button', { name: 'Send', exact: true })
const composer = (ctx: StepContext): Locator => ctx.root.getByRole('textbox', { name: 'Message' })

async function park(ctx: StepContext): Promise<void> {
  await ctx.page.mouse.move(2, 2)
}

async function blur(ctx: StepContext): Promise<void> {
  await ctx.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}

async function state(ctx: StepContext): Promise<string | null> {
  return ctx.root.locator('[data-state]').first().getAttribute('data-state')
}

// motion 的 JS 动画要推进假时钟；CSS 过渡由 finishAnimations 结束。
// 占位符和真实值的切换是 AnimatePresence mode="wait"：先退出（带逐个错开的延迟），退出结束后才挂进场的那一个，
// 上游的 React 渲染不走假时钟，进场的元素要隔一段真实时间才出现，所以做两轮：先推进并结束动画，等真实时间，再来一遍。
async function settle(ctx: StepContext): Promise<void> {
  for (let round = 0; round < 2; round++) {
    await advanceClock(ctx.page, 600)
    await finishAnimations(ctx.page)
    await ctx.page.waitForTimeout(300)
    await advanceClock(ctx.page, 200)
  }
}

// 等回复写完（data-state=idle），再等 420ms 的“换回真实值”和换回的动画，每 50ms 推进一次。
async function waitReply(ctx: StepContext): Promise<void> {
  for (let i = 0; i < 400; i++) {
    if (await state(ctx) === 'idle')
      break
    await advanceClock(ctx.page, 50)
  }
  if (await state(ctx) !== 'idle')
    throw new Error(`回复一直没写完（${ctx.side}）`)
  await advanceClock(ctx.page, 900)
  await settle(ctx)
}

async function hoverSettled(ctx: StepContext, target: Locator): Promise<void> {
  await blur(ctx)
  await ctx.hover(target)
  await settle(ctx)
}

// 聚焦后按一下 Shift，focus-visible 才会出现。
async function focusVisible(ctx: StepContext, target: Locator): Promise<void> {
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
    return el.getAttribute('aria-label') ?? el.textContent?.trim().replace(/\s+/g, ' ') ?? el.tagName
  })
}

async function expectActive(ctx: StepContext, expected: string | RegExp): Promise<void> {
  const value = await active(ctx)
  const ok = typeof expected === 'string' ? value === expected : expected.test(value)
  if (!ok)
    throw new Error(`焦点应该在 ${expected}，实际 ${value}（${ctx.side}）`)
}

async function bodyText(ctx: StepContext): Promise<string> {
  return ((await ctx.root.textContent()) ?? '').replace(/\s+/g, ' ')
}

async function expectText(ctx: StepContext, text: string, present = true): Promise<void> {
  const body = await bodyText(ctx)
  if (body.includes(text) !== present)
    throw new Error(`文字 “${text}” 应该${present ? '在' : '不在'}卡片里：${body}（${ctx.side}）`)
}

async function expectPressed(ctx: StepContext, target: Locator, expected: boolean): Promise<void> {
  const value = await target.getAttribute('aria-pressed')
  if (value !== String(expected))
    throw new Error(`aria-pressed 应该是 ${expected}，实际 ${value}（${ctx.side}）`)
}

// 清空输入框并输入新的文字（假的邮箱、电话、密钥）。
async function replaceText(ctx: StepContext, text: string): Promise<void> {
  await ctx.click(composer(ctx))
  await ctx.key('ControlOrMeta+a')
  await ctx.key('Backspace')
  await ctx.type(text)
}

export default defineSteps([
  { name: 'rest', run: settle },

  // 悬停 / 聚焦芯片：文字里对应的高亮变深（亮橙色加 1px 描边）。
  { name: 'hover-chip', run: async (ctx) => {
    await hoverSettled(ctx, chip(ctx, 'PERSON_1'))
  } },
  { name: 'focus-chip', run: async (ctx) => {
    await focusVisible(ctx, chip(ctx, 'EMAIL_1'))
    await expectActive(ctx, /EMAIL_1/)
  } },
  // 带锁的密钥芯片：悬停没有底色变化（cursor-default），点不动。
  { name: 'hover-chip-secret', run: async (ctx) => {
    await hoverSettled(ctx, chip(ctx, 'SECRET_1'))
  } },
  { name: 'focus-chip-secret', run: async (ctx) => {
    await focusVisible(ctx, chip(ctx, 'SECRET_1'))
    await expectActive(ctx, /SECRET_1/)
  } },
  { name: 'click-chip-secret', run: async (ctx) => {
    await ctx.click(chip(ctx, 'SECRET_1'))
    await park(ctx)
    await settle(ctx)
    await expectPressed(ctx, chip(ctx, 'SECRET_1'), true)
    await expectText(ctx, '5 items will be masked.')
  } },
  { name: 'hover-send', run: async (ctx) => {
    await hoverSettled(ctx, send(ctx))
  } },
  { name: 'focus-send', run: async (ctx) => {
    await focusVisible(ctx, send(ctx))
    await expectActive(ctx, 'Send')
  } },
  { name: 'hover-view', run: async (ctx) => {
    await hoverSettled(ctx, view(ctx, 'Model sees'))
  } },
  { name: 'focus-view', run: async (ctx) => {
    await focusVisible(ctx, view(ctx, 'Model sees'))
    await expectActive(ctx, 'Model sees')
  } },

  // 点 EMAIL_1：这一项照原样发送（划掉，文字里的高亮变虚线下划线），页脚变成 4 项。
  { name: 'keep-email', run: async (ctx) => {
    await ctx.click(chip(ctx, 'EMAIL_1'))
    await park(ctx)
    await settle(ctx)
    await expectPressed(ctx, chip(ctx, 'EMAIL_1'), false)
    await expectText(ctx, '4 items will be masked.')
  } },
  { name: 'hover-kept-chip', run: async (ctx) => {
    await hoverSettled(ctx, chip(ctx, 'EMAIL_1'))
  } },
  { name: 'focus-kept-chip', run: async (ctx) => {
    await focusVisible(ctx, chip(ctx, 'EMAIL_1'))
    await expectActive(ctx, /is sent as is\. Mask it again/)
  } },

  // Enter 发送：用户气泡里邮箱是原文（保留了），其余是占位符；回复一个词一个词写出来，占位符是芯片。
  { name: 'send-mid', run: async (ctx) => {
    await blur(ctx)
    await ctx.click(composer(ctx))
    await ctx.key('Enter')
    await advanceClock(ctx.page, 700)
  }, check: 'info' },
  { name: 'stream-mid', run: async (ctx) => {
    await advanceClock(ctx.page, 800)
  }, check: 'info' },
  // 回复写完、真实值换回来（密钥始终是芯片）。
  { name: 'reply-restored', run: async (ctx) => {
    await park(ctx)
    await waitReply(ctx)
    await expectText(ctx, 'Hi Dana Whitfield, thanks for bearing with us.')
    await expectText(ctx, 'dana.whitfield@acme.co')
  } },

  // 切到 Model sees：所有真实值（用户气泡里保留的邮箱、回复里的人名、卡号、电话）都显示成占位符。
  { name: 'model-view-mid', run: async (ctx) => {
    await ctx.click(view(ctx, 'Model sees'))
    await park(ctx)
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'model-view', run: async (ctx) => {
    await settle(ctx)
    await expectPressed(ctx, view(ctx, 'Model sees'), true)
    await expectText(ctx, 'Hi PERSON_1, thanks for bearing with us.')
  } },
  { name: 'you-view-mid', run: async (ctx) => {
    await ctx.click(view(ctx, 'You see'))
    await park(ctx)
    await advanceClock(ctx.page, 100)
  }, check: 'info' },
  { name: 'you-view', run: async (ctx) => {
    await settle(ctx)
    await expectPressed(ctx, view(ctx, 'You see'), true)
    await expectText(ctx, 'Hi Dana Whitfield, thanks for bearing with us.')
  } },
  // 发送之后输入框空了：占位文字、“Nothing to mask”、“Sent exactly as written”、发送按钮禁用。
  { name: 'empty-composer', run: async (ctx) => {
    await blur(ctx)
    await settle(ctx)
    await expectText(ctx, 'Nothing to mask')
    await expectText(ctx, 'Sent exactly as written')
  } },

  // 输入新的文字（假的邮箱、电话、密钥）：边打边出芯片（popLayout 淡入）。
  { name: 'type-mid', run: async (ctx) => {
    await replaceText(ctx, 'Email jo.test@example.com or call +1 202 555 0147 about key sk_test_abcd1234efgh')
    await advanceClock(ctx.page, 60)
  }, check: 'info' },
  { name: 'type-sensitive', run: async (ctx) => {
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, '3 items will be masked.')
  } },
  // 不匹配任何规则的文字：芯片全部淡出，页脚 “Sent exactly as written”。
  { name: 'type-plain', run: async (ctx) => {
    await replaceText(ctx, 'Thanks, that works for me')
    await settle(ctx)
    await expectText(ctx, 'Nothing to mask')
  } },
  // Shift+Enter 换行，不发送；输入框增高。
  { name: 'newline', run: async (ctx) => {
    await replaceText(ctx, 'Email jo.test@example.com')
    await ctx.key('Shift+Enter')
    await ctx.type('and call +1 202 555 0147')
    await settle(ctx)
    await expectText(ctx, '2 items will be masked.')
  } },
  // 点发送按钮发送第二条：对话区滚动到底，回复开始写。
  { name: 'send-click-mid', run: async (ctx) => {
    await ctx.click(send(ctx))
    await park(ctx)
    await advanceClock(ctx.page, 600)
  }, check: 'info' },
  { name: 'reply-two', run: async (ctx) => {
    await waitReply(ctx)
    await expectText(ctx, 'or call us back on +1 202 555 0147')
  } },
  { name: 'model-view-two', run: async (ctx) => {
    await ctx.click(view(ctx, 'Model sees'))
    await park(ctx)
    await settle(ctx)
    await expectText(ctx, 'or call us back on PHONE_1')
  } },
])
