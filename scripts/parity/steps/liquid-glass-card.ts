import type { Locator, Page } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'
import { LIGHT_FOCUS_RING_500, lightRing500 } from '../upstream-css.ts'

// 唱片自动播放：先是 rAF 驱动的加速，转满后交给 WAAPI 匀速转动（截图时无限动画被取消，回到最后一次写入的角度），
// 所以两边的起点要对齐。标志性状态：电平条被第一帧 rAF 改写过（服务端渲染的是 scaleY(0.14)，改写后是 scaleY(0.140)…）。
// 只用 locator.count()，不会等待元素出现。
// upstreamCss 里的聚焦环、图形颜色：a11y-adjustments.json 里记录的非文字对比度调整套到上游上，比较只看有意改动以外的部分。
export const options = defineStepOptions({
  upstreamCss: `
    ${LIGHT_FOCUS_RING_500}
    ${lightRing500('ring-zinc-400')}
  `,
  syncStart: {
    ready: ({ root }) => root.locator('span.origin-bottom:not([style*="scaleY(0.14)"])').count().then(count => count > 0),
  },
})

const disc = (root: Locator): Locator => root.locator('[data-now-playing-disc]')
const slider = (root: Locator): Locator => root.getByRole('slider', { name: 'Seek' })

async function box(target: Locator): Promise<{ x: number, y: number, width: number, height: number }> {
  const found = await target.boundingBox()
  if (!found)
    throw new Error('找不到元素')
  return found
}

// 绕唱片中心转一段角度：按下点在半径 40px 的位置（中心附近 10px 内是死区），每帧转 stepDeg 度。
async function spin(page: Page, root: Locator, frames: number, stepDeg: number, frameMs: number): Promise<void> {
  const b = await box(disc(root))
  const cx = b.x + b.width / 2
  const cy = b.y + b.height / 2
  const at = (deg: number): [number, number] => [cx + 40 * Math.cos((deg * Math.PI) / 180), cy + 40 * Math.sin((deg * Math.PI) / 180)]
  await page.mouse.move(...at(0))
  await page.mouse.down()
  for (let i = 1; i <= frames; i++) {
    await page.mouse.move(...at(i * stepDeg))
    await advanceClock(page, frameMs)
  }
}

// 转动停住一会儿再松手：最后一次移动距松手超过 60ms，松手速度为 0（两边一致）。
function spinAndRest(frames: number, stepDeg: number) {
  return async ({ page, root }: StepContext): Promise<void> => {
    await spin(page, root, frames, stepDeg, 16)
    await advanceClock(page, 100)
    await page.mouse.up()
  }
}

const press = (name: string) => ({ root, click }: StepContext): Promise<void> => click(root.getByRole('button', { name, exact: true }))

// 点进度条上的某个位置（比例 0–1）。
function clickBar(fraction: number) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const b = await box(slider(root))
    await page.mouse.move(b.x + b.width * fraction, b.y + b.height / 2)
    await page.mouse.down()
    await page.mouse.up()
  }
}

// 按住进度条拖到容器之外：轨道被拉长变细，松手后弹回。
function dragBar(toX: number, release: boolean) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const b = await box(slider(root))
    const y = b.y + b.height / 2
    await page.mouse.move(b.x + b.width * 0.3, y)
    await page.mouse.down()
    for (let i = 1; i <= 6; i++) {
      await page.mouse.move(b.x + b.width * 0.3 + ((toX - (b.x + b.width * 0.3)) * i) / 6, y)
      await advanceClock(page, 16)
    }
    if (release)
      await page.mouse.up()
  }
}

async function focusSlider({ root, page }: StepContext, key: string): Promise<void> {
  await slider(root).focus()
  await page.keyboard.press(key)
}

export default defineSteps([
  { name: 'rest' },
  // 走几秒：计时器的数字滚动，电平条跟着起伏。
  { name: 'play-2s', advance: 2000 },
  { name: 'play-6s', advance: 4000 },
  // 暂停：唱针抬起，唱片减速到停，电平条回落。
  { name: 'pause-mid', run: press('Pause'), advance: 120, check: 'info' },
  { name: 'pause', advance: 2500 },
  // 继续：唱针落下，唱片加速。
  { name: 'play-mid', run: press('Play'), advance: 150, check: 'info' },
  { name: 'play', advance: 2500 },
  // 下一首、上一首（超过 3 秒的位置先回到开头，再按一次才换歌）。
  { name: 'next', run: press('Next track'), advance: 600 },
  { name: 'next-2s', advance: 2000 },
  { name: 'previous-restart', run: press('Previous track'), advance: 600 },
  { name: 'previous-track', run: press('Previous track'), advance: 600 },
  { name: 'previous-wrap', run: press('Previous track'), advance: 600 },
  // 键盘跳转：方向键 ±5 秒，Home 回到开头，End 跳到结尾前 1 秒，随后自动换到下一首。
  { name: 'key-right', run: ctx => focusSlider(ctx, 'ArrowRight'), advance: 300 },
  { name: 'key-right-x2', run: async ({ page }) => {
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
  }, advance: 300 },
  { name: 'key-left', run: ({ key }) => key('ArrowLeft'), advance: 300 },
  { name: 'key-home', run: ({ key }) => key('Home'), advance: 300 },
  { name: 'key-end', run: ({ key }) => key('End'), advance: 300 },
  { name: 'auto-next', advance: 2500 },
  // 点进度条跳转。
  { name: 'bar-click', run: clickBar(0.6), advance: 300 },
  // 拖到进度条右侧之外：橡皮筋式拉伸，松手弹回。
  { name: 'bar-rubber-hold', run: dragBar(900, false), advance: 100, check: 'info' },
  { name: 'bar-rubber-release', run: ({ page }) => page.mouse.up(), advance: 1200 },
  // 转唱片：按住停转，慢慢拧动，时间跟着角度走。
  { name: 'disc-hold', run: spinAndRest(12, 6), advance: 50, check: 'info' },
  { name: 'disc-released', advance: 2500 },
  // 反向拧。
  { name: 'disc-reverse', run: spinAndRest(12, -8), advance: 2500 },
  // 暂停后转唱片。
  { name: 'pause-again', run: press('Pause'), advance: 2500 },
  { name: 'disc-while-paused', run: spinAndRest(10, 10), advance: 2500 },
  { name: 'resume', run: press('Play'), advance: 3000 },
])
