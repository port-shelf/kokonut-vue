import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 卡片高 30rem（480px），加上 32px 内边距比默认的 400px 容器高，加高容器。
// 进入视口后自动开始打印（rAF 里按行进纸，行间停顿用 Math.random），起点取决于各自页面的加载。
// 状态文字一变成 “Printing…” 就是共同起点；用 count 不等待。
export const options = defineStepOptions({
  box: { height: 544 },
  syncStart: {
    ready: async ({ root }) => (await root.getByText('Printing…', { exact: true }).count()) > 0,
  },
})

// 打印、摆动、撕下后的下落都是 rAF 模拟（受假时钟控制）。松手速度取事件的 timeStamp（真实时间），
// 所以靠速度判定的甩出、拉扯用 info；慢速拖动和键盘撕下是确定的，用 strict。

const paper = (root: Locator): Locator => root.getByLabel(/^Receipt from/)

function settle(ms = 4000) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await page.waitForTimeout(500)
  }
}

// 抓住纸，慢慢拖动 (dx, dy)，每帧之间假时钟走 80ms，再按需松手。
function dragSlow(dx: number, dy: number, release: boolean) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await paper(root).boundingBox()
    if (!box)
      throw new Error('找不到纸')
    const x = box.x + box.width / 2
    const y = box.y + box.height / 3
    await page.mouse.move(x, y)
    await page.mouse.down()
    const frames = 8
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(x + (dx * i) / frames, y + (dy * i) / frames)
      await advanceClock(page, 80)
    }
    await page.waitForTimeout(200)
    if (release)
      await page.mouse.up()
  }
}

export default defineSteps([
  // 打印中途的行数取决于随机的行间停顿，两边消耗的随机数不同，只记录；打印完后才是确定状态。
  { name: 'printing', advance: 1000, check: 'info' },
  { name: 'rest', run: settle(6000) },
  { name: 'sideways-held', run: dragSlow(30, 20, false), advance: 300, check: 'info' },
  { name: 'sideways-released', run: ({ up }) => up(), advance: 4000 },
  { name: 'tear-key', run: async ({ root, key }) => {
    const button = root.getByRole('button', { name: 'Tear off receipt' })
    await button.waitFor()
    await button.focus()
    await key('Enter')
  }, advance: 150, check: 'info' },
  { name: 'tear-key-settled', run: settle(4000) },
  { name: 'print-another', run: ({ key }) => key('Enter'), advance: 6000 },
  { name: 'printed-again', run: settle(2000) },
  { name: 'pull-held', run: dragSlow(0, 120, false), advance: 300, check: 'info' },
  { name: 'pull-thrown', run: ({ up }) => up(), advance: 4000, check: 'info' },
  { name: 'torn-gone', run: settle(1000), check: 'info' },
])
