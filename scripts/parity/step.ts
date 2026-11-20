/**
 * 交互步骤（pnpm parity --steps）的类型和通用辅助函数，供 steps/<slug>.ts 使用。
 * 每个步骤在上游和我们的页面上各执行一遍，然后各截一张图比较。
 */
import type { Locator, Page } from 'playwright'

export type Side = 'upstream' | 'ours'

export interface StepContext {
  page: Page
  /** 这一侧的演示容器（上游 .preview-surface，我们 .stage）。步骤里的定位都要从它出发，上游页面上还有别的菜单和按钮。 */
  root: Locator
  side: Side
  /** 鼠标移到元素中心。 */
  hover: (target: Locator) => Promise<void>
  /** 鼠标移到元素中心并点击。 */
  click: (target: Locator) => Promise<void>
  /** 鼠标移到元素中心并按下（不松开），配合 up 做按住。 */
  down: (target: Locator) => Promise<void>
  /** 松开鼠标。 */
  up: () => Promise<void>
  /** 从元素中心按下、拖动 (dx, dy) 后松开；frames 帧里每帧之间假时钟走 frameMs，这样依赖时间的速度计算两边一致。 */
  drag: (target: Locator, dx: number, dy: number, options?: { frames?: number, frameMs?: number, release?: boolean }) => Promise<void>
  /** 键盘按键，如 'Escape'、'Control+Enter'。 */
  key: (name: string) => Promise<void>
  /** 逐字输入，每个字符之间假时钟走 delayMs（默认 0）。 */
  type: (text: string, delayMs?: number) => Promise<void>
}

/**
 * 假时钟往前走 ms 毫秒，切成小段，每段之间让真实的事件循环转一下。
 * 不切的话 runFor 是同步跑完的，React 调度器（MessageChannel，不受假时钟控制）来不及渲染，
 * 渲染里注册的定时器会晚好几百毫秒才开始计时，上游就会比我们慢。
 */
/**
 * 让进出场动画在截图前真正结束，两边落在同一个状态：
 * motion 的透明度、位移动画走 Web Animations，在假时钟下不会自己往前走；Playwright 截图时虽然会把它们快进到终点，
 * 但上游（motion/react）要等动画结束回调里才写入最终值，于是截到的上游还停在起点、我们已经在终点。
 * 这里先把页面上所有动画 finish()，等一段真实时间让回调跑完，再推进一点假时钟。用在进出场动画之后的 strict 步骤里。
 */
export async function finishAnimations(page: Page, realWaitMs = 600): Promise<void> {
  await page.evaluate(() => document.getAnimations().forEach(animation => animation.finish()))
  await page.waitForTimeout(realWaitMs)
  await advanceClock(page, 100)
}

export async function advanceClock(page: Page, ms: number, slice = 50): Promise<void> {
  for (let left = ms; left > 0; left -= slice) {
    await page.clock.runFor(Math.min(slice, left))
    await new Promise(done => setTimeout(done, 4))
  }
}

export interface Step {
  /** 步骤名，会出现在报告和截图文件名里，同一个文件里不能重复。 */
  name: string
  /** 要做的操作；省略就是只截图（比如静止状态）。 */
  run?: (ctx: StepContext) => Promise<void>
  /** run 之后假时钟再往前走多少毫秒再截图，默认 0。 */
  advance?: number
  /** 'box'（默认）截 720×400 的容器；'viewport' 截整个 1280×720 页面，用于传送到 body 的浮层。 */
  capture?: 'box' | 'viewport'
  /** 'strict'（默认）超限算失败；'info' 只记录不判，用于动画中途帧。 */
  check?: 'strict' | 'info'
  /** 覆盖默认的 1% 阈值（0 到 1）。用了就要在步骤旁边的注释里写清原因。 */
  limit?: number
}

export function defineSteps(steps: Step[]): Step[] {
  return steps
}

async function centerOf(target: Locator): Promise<{ x: number, y: number }> {
  const box = await target.boundingBox()
  if (!box)
    throw new Error(`找不到元素的位置：${target}`)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

export function createContext(page: Page, root: Locator, side: Side): StepContext {
  const move = async (target: Locator): Promise<void> => {
    const { x, y } = await centerOf(target)
    await page.mouse.move(x, y)
  }
  return {
    page,
    root,
    side,
    hover: move,
    async click(target) {
      await move(target)
      await page.mouse.down()
      await page.mouse.up()
    },
    async down(target) {
      await move(target)
      await page.mouse.down()
    },
    up: () => page.mouse.up(),
    async drag(target, dx, dy, { frames = 8, frameMs = 16, release = true } = {}) {
      const { x, y } = await centerOf(target)
      await page.mouse.move(x, y)
      await page.mouse.down()
      for (let i = 1; i <= frames; i++) {
        await page.mouse.move(x + (dx * i) / frames, y + (dy * i) / frames)
        await advanceClock(page, frameMs)
      }
      if (release)
        await page.mouse.up()
    },
    key: name => page.keyboard.press(name),
    async type(text, delayMs = 0) {
      for (const char of text) {
        await page.keyboard.type(char)
        if (delayMs > 0)
          await advanceClock(page, delayMs)
      }
    },
  }
}
