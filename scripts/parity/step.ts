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
 * 这里先把页面上所有有终点的动画 finish()（无限循环的动画，如光标闪烁，会被跳过），等一段真实时间让回调跑完，再推进一点假时钟。用在进出场动画之后的 strict 步骤里。
 */
export async function finishAnimations(page: Page, realWaitMs = 600): Promise<void> {
  // 无限循环的动画（比如光标闪烁）没有终点，finish() 会抛错，跳过。
  await page.evaluate(() => document.getAnimations().forEach((animation) => {
    if (Number.isFinite(animation.effect?.getComputedTiming().endTime))
      animation.finish()
  }))
  await page.waitForTimeout(realWaitMs)
  await advanceClock(page, 100)
}

export async function advanceClock(page: Page, ms: number, slice = 50): Promise<void> {
  for (let left = ms; left > 0; left -= slice) {
    await page.clock.runFor(Math.min(slice, left))
    await new Promise(done => setTimeout(done, 4))
  }
}

/** 步骤文件可选导出的 options（用 defineStepOptions 包一层），不导出就和以前完全一样。 */
export interface StepOptions {
  /**
   * 自动播放的组件（打字机、循环轮播……）的同步起点。
   * 默认做法是页面加载时假时钟按真实时间走、加载完再快进到同一时刻，自动播放的组件两边开始的时间不同（取决于各自的加载耗时），
   * 快进后停在循环的不同位置。开启后：假时钟在导航前暂停，加载期间不走假时间；加载完后每侧用 advanceClock 一小段一小段往前推，
   * 直到 ready(ctx) 为 true，这一刻对这一侧就是 t=0，之后两边执行同样的步骤。
   * ready 应该检查组件自己的标志性状态（比如打出第一个字的瞬间），而不是“页面加载完”；上限 maxMs（默认 10000 假毫秒），超过报错。
   */
  syncStart?: {
    ready: (ctx: StepContext) => Promise<boolean>
    /** 最多推进多少假毫秒，默认 10000。 */
    maxMs?: number
    /** 每次推进多少假毫秒，默认 50。 */
    sliceMs?: number
    /**
     * 静止截图在挂载后推进多少假毫秒，默认 3000（run.ts 的 STATIC_SYNC_MS）。从挂载算起，不是从 ready 那一刻（静止截图不调用 ready）。只在默认时刻正好落在循环的切换瞬间时改
     * （例：ai-text-loading 每 1500ms 换词，3000ms 时 Vue 已在微任务里换了词，React 的渲染不走假时钟还没换），取两次切换之间已静止的时刻。
     */
    staticMs?: number
  }
  /**
   * 页面加载完后把演示容器隐藏一下再显示，两边都从一次全新的绘制开始（静止截图和交互步骤都生效）。
   * 只给需要的组件开：上游懒加载的演示会留下光栅化状态（card-flip 正面那层 translateZ 的文字比全新绘制低 1px），
   * 但会自己量尺寸、看可见性的组件（morph-popover、dynamic-text）被隐藏一下会重新测量或重启，反而对不上。
   */
  repaint?: boolean
  /**
   * 演示比默认的 720×400 容器高时（截图会裁掉下半部分，下面的交互也点不到），把容器加高（静止截图和交互步骤都生效）。
   * 只改高度，宽度固定 720，保证响应式布局两边一样；最大 960。比 720 高时这个组件的视口也加高到同样高度（两边一样），'viewport' 截图也随之变高。
   */
  box?: { height: number }
  /**
   * 注入到上游页面的样式（静止截图和交互步骤都生效），只用来把 registry/a11y-adjustments.json 里记录过的对比度调整套到上游上，
   * 让比较只看这些有意改动以外的部分，不用给步骤放宽 limit。选择器从演示容器 `.preview-surface` 出发，颜色写 Tailwind 调色板里的具体值。
   * 例：`.preview-surface .bg-sky-600 { background-color: oklch(50% 0.134 242.749) !important; }`。
   */
  upstreamCss?: string
  /**
   * 页面一开始解析就把盒子样式注入进去（静止截图和交互步骤都生效），而不是加载完才套。
   * 只给挂载时就按容器宽度摆放内容的组件开（例：shape-hero 的物理堆按 world.width 撒开）：我们的 SSG 页面一加载就水合，
   * 默认做法下它量到的是套盒子前的宽度；上游的演示是懒挂载的，挂载时盒子已经套好，两边的堆就完全不同。
   */
  earlyBox?: boolean
  /**
   * 让两边的种子随机数序列在组件取第一个随机数时对齐（静止截图和交互步骤都生效）。两边的 Math.random 都换成了同一个种子的生成器，
   * 但上游是线上页面：站点自己的模块会先取几个，Cloudflare 的统计脚本也会取、而且早晚不定。开启后上游拦掉统计脚本，
   * 我们这边在页面脚本运行前空取 oursSkip 个，补上上游站点模块先取的那几个（例：flow-field 为 2）。数字用探针量：
   * 在组件第一次取随机数时数两边各已取了多少。
   */
  alignRandom?: { oursSkip: number }
}

export function defineStepOptions(options: StepOptions): StepOptions {
  return options
}

/**
 * 同步起点的推进循环：先检查一次，再每次推进 sliceMs 直到 ready；到上限仍未就绪就抛错。
 * 推进函数和检查函数由调用方传入（真实运行时是 advanceClock 和步骤文件的 ready），所以可以用假的实现单测。
 */
export async function advanceUntilReady(
  ready: () => Promise<boolean>,
  advance: (ms: number) => Promise<void>,
  { maxMs = 10_000, sliceMs = 50 }: { maxMs?: number, sliceMs?: number } = {},
): Promise<number> {
  let elapsed = 0
  while (!(await ready())) {
    if (elapsed >= maxMs)
      throw new Error(`同步起点：推进 ${elapsed}ms（假时钟）后组件仍未就绪`)
    await advance(sliceMs)
    elapsed += sliceMs
  }
  return elapsed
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
  /**
   * 先关掉页面、重新打开演示（盒子、upstreamCss、syncStart 都照常），再执行这一步。
   * 用于互斥的分支：演示走到终点（完成、跳过）后回不去，另一条分支从这里重新开始（例：ai-connect 的 Not now）。
   */
  fresh?: boolean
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
