import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// upstreamCss 里的聚焦环、图形颜色：a11y-adjustments.json 里记录的非文字对比度调整套到上游上，比较只看有意改动以外的部分。
export const options = defineStepOptions({
  upstreamCss: `
    .preview-surface .focus-visible\\:outline-zinc-400:focus-visible { outline-color: oklch(55.2% 0.016 285.938) !important; }
  `,
})

// 笔尖是弹簧，墨迹宽度跟速度走，全部在 rAF 里（受假时钟控制）。每次 pointermove 之间推进固定的 16ms，两边的
// 弹簧、点间距、线宽都是同一份数字；抬笔后笔尖追上指针才收笔，所以抬笔之后要推进足够久再用 strict。

const canvas = (root: Locator): Locator => root.locator('canvas')
const button = (root: Locator, name: string): Locator => root.getByRole('button', { name, exact: true })

type Path = Array<[number, number]>

// 一条 S 形的笔画，坐标是相对画布左上角的 px。
const WAVE: Path = Array.from({ length: 28 }, (_, i): [number, number] => [
  50 + i * 10,
  100 + Math.sin(i / 3) * 40,
])
// 一条斜线。
const SLASH: Path = Array.from({ length: 16 }, (_, i): [number, number] => [
  80 + i * 12,
  50 + i * 6,
])

// 按下、沿路径拖动、每步推进假时钟 frameMs；hold 为真时不抬笔。
function stroke(path: Path, options: { hold?: boolean, frameMs?: number } = {}) {
  const { hold = false, frameMs = 16 } = options
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await canvas(root).boundingBox()
    if (!box)
      throw new Error('找不到画布')
    const [first, ...rest] = path
    await page.mouse.move(box.x + first![0], box.y + first![1])
    await page.mouse.down()
    await advanceClock(page, frameMs)
    for (const [x, y] of rest) {
      await page.mouse.move(box.x + x, box.y + y)
      await advanceClock(page, frameMs)
    }
    if (!hold)
      await page.mouse.up()
  }
}

// 笔尖追上指针、收笔，再等 CSS 过渡（“Sign here” 的淡出、按钮底色）走完。
function settle(ms = 1500) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await page.waitForTimeout(400)
  }
}

export default defineSteps([
  { name: 'rest' },
  { name: 'drawing', run: stroke(WAVE, { hold: true }), check: 'info' },
  { name: 'drawing-held', run: async ({ page }) => {
    await advanceClock(page, 600)
    await page.waitForTimeout(400)
  } },
  { name: 'stroke-done', run: async (ctx) => {
    await ctx.up()
    await settle()(ctx)
  } },
  { name: 'second-stroke', run: async (ctx) => {
    await stroke(SLASH)(ctx)
    await settle()(ctx)
  } },
  { name: 'undo', run: async (ctx) => {
    await ctx.click(button(ctx.root, 'Undo'))
    await settle(300)(ctx)
  } },
  { name: 'clear-mid', run: async (ctx) => {
    await ctx.click(button(ctx.root, 'Clear'))
    await advanceClock(ctx.page, 200)
  }, check: 'info' },
  { name: 'cleared', run: settle() },
  { name: 'dot', run: async (ctx) => {
    const box = await canvas(ctx.root).boundingBox()
    if (!box)
      throw new Error('找不到画布')
    await ctx.page.mouse.move(box.x + 190, box.y + 90)
    await ctx.page.mouse.down()
    await advanceClock(ctx.page, 50)
    await ctx.page.mouse.up()
    await settle()(ctx)
  } },
  { name: 'undo-shortcut', run: async (ctx) => {
    await canvas(ctx.root).focus()
    await ctx.key('Control+z')
    await settle(300)(ctx)
  } },
  { name: 'draw-for-delete', run: async (ctx) => {
    await stroke(WAVE)(ctx)
    await settle()(ctx)
  } },
  { name: 'delete-key', run: async (ctx) => {
    await canvas(ctx.root).focus()
    await ctx.key('Delete')
    await settle(1200)(ctx)
  } },
])
