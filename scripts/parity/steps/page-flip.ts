import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 演示比默认的 400px 容器高（书 3:2 加页码行），加高容器，整个演示都参与比较。
// upstreamCss：上下页按钮的聚焦环（a11y-adjustments.json 里 page-flip 的记录）。上游是 focus-visible:ring-emerald-700/50，
// 暗色下还被 dark:ring-white/15 盖过；我们两种模式都是 emerald-700。
export const options = defineStepOptions({
  box: { height: 560 },
  upstreamCss: [
    '.preview-surface button.focus-visible\\:ring-emerald-700\\/50:focus-visible { --tw-ring-color: oklch(50.8% 0.118 165.612) !important; }',
  ].join('\n'),
})

// 翻页是 motion 的 animate（rAF，受假时钟控制）；书本整体居中的位移是 CSS 过渡（500ms，走真实时间）。
// 动画中途只用 info，落定后（假时钟走完、再等真实时间让居中过渡结束）才用 strict。

const book = (root: Locator): Locator => root.locator('.touch-none')

async function rect(target: Locator): Promise<{ x: number, y: number, width: number, height: number }> {
  const box = await target.boundingBox()
  if (!box)
    throw new Error('找不到书')
  return box
}

function settle(ms = 1500) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await page.waitForTimeout(700)
  }
}

// 鼠标移到书里的位置（按书宽、书高的比例）。
function moveTo(fx: number, fy: number) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await rect(book(root))
    await page.mouse.move(box.x + box.width * fx, box.y + box.height * fy)
    await advanceClock(page, 100)
  }
}

// 从 (fx, fy) 按下，逐帧拖到 (tx, ty)，之后按需松开。
function dragPage(from: [number, number], to: [number, number], release = true, frames = 10) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await rect(book(root))
    const at = (p: [number, number], k = 1): [number, number] => [
      box.x + box.width * (from[0] + (p[0] - from[0]) * k),
      box.y + box.height * (from[1] + (p[1] - from[1]) * k),
    ]
    const start = at(from, 0)
    await page.mouse.move(start[0], start[1])
    await page.mouse.down()
    for (let i = 1; i <= frames; i++) {
      const p = at(to, i / frames)
      await page.mouse.move(p[0], p[1])
      await advanceClock(page, 40)
    }
    if (release)
      await page.mouse.up()
  }
}

// 把鼠标移出书，免得悬停的翻角影响下一步。
async function leave({ page }: StepContext): Promise<void> {
  await page.mouse.move(2, 2)
  await advanceClock(page, 400)
}

const nav = (root: Locator, name: string): Locator => root.getByRole('button', { name })

async function release({ page }: StepContext): Promise<void> {
  await page.mouse.up()
}

async function leaveAndSettle(ctx: StepContext): Promise<void> {
  await leave(ctx)
  await settle(1500)(ctx)
}

function releaseAndSettle(ms: number) {
  return async (ctx: StepContext): Promise<void> => {
    await release(ctx)
    await settle(ms)(ctx)
  }
}

async function focusNextAndPress({ root, key }: StepContext): Promise<void> {
  await nav(root, 'Next page').focus()
  await key('ArrowRight')
}

export default defineSteps([
  { name: 'rest' },
  // 悬停在右下角：页角微微翘起。
  { name: 'peek-corner', run: moveTo(0.97, 0.95), advance: 200 },
  { name: 'peek-away', run: moveTo(0.75, 0.5), advance: 600 },
  // 点页角：整页翻过去。
  { name: 'tap-turn-mid', run: dragPage([0.97, 0.95], [0.97, 0.95], false, 1), advance: 0, check: 'info' },
  { name: 'tap-release', run: release, advance: 250, check: 'info' },
  { name: 'tap-turn', run: leaveAndSettle },
  // 按钮：下一页。
  { name: 'next-button-mid', run: ({ root, click }) => click(nav(root, 'Next page')), advance: 250, check: 'info' },
  { name: 'next-button', run: settle() },
  // 拖：把右页的角拖过书脊。
  { name: 'drag-over-mid', run: dragPage([0.97, 0.95], [0.3, 0.7], false), advance: 0, check: 'info' },
  { name: 'drag-over', run: releaseAndSettle(1500) },
  // 拖：没过书脊就松手，页回弹。
  { name: 'drag-short-held', run: dragPage([0.97, 0.05], [0.75, 0.3], false), advance: 0 },
  { name: 'drag-short', run: releaseAndSettle(1000) },
  // 拖左页回到上一页。
  { name: 'drag-back', run: dragPage([0.03, 0.95], [0.7, 0.6]), advance: 1500 },
  { name: 'drag-back-settled', run: settle(0) },
  // 键盘：方向键翻页（焦点在按钮上）。
  { name: 'key-right', run: focusNextAndPress, advance: 1500 },
  { name: 'key-right-settled', run: settle(0) },
  { name: 'key-left', run: ({ key }) => key('ArrowLeft'), advance: 1500 },
  { name: 'key-left-settled', run: settle(0) },
  // 翻到最后一页（封底单独居中），再回到封面。
  { name: 'key-to-end', run: async ({ page, key }) => {
    for (let i = 0; i < 6; i++) {
      await key('ArrowRight')
      await advanceClock(page, 800)
    }
  }, advance: 0 },
  { name: 'end-settled', run: settle(0) },
  { name: 'key-back-to-start', run: async ({ page, key }) => {
    for (let i = 0; i < 6; i++) {
      await key('ArrowLeft')
      await advanceClock(page, 800)
    }
  }, advance: 0 },
  { name: 'start-settled', run: settle(0) },
  // 聚焦后按一下 Shift，focus-visible 才会出现：上一页、下一页按钮的聚焦环。
  { name: 'focus-next', run: async (ctx) => {
    await leave(ctx)
    await nav(ctx.root, 'Next page').focus()
    await ctx.key('Shift')
  }, advance: 300 },
  { name: 'focus-prev', run: async ({ root, key }) => {
    await nav(root, 'Previous page').focus()
    await key('Shift')
  }, advance: 300 },
])
