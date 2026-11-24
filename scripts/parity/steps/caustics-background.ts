import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 演示的最小高度是 560（min-h-[560px]），默认 400 的容器会裁掉下面。
// 画布和遮罩（标题、按钮的影子）按挂载时量到的根元素宽高、文字位置铺（build），所以 earlyBox：盒子样式在页面开始解析时就注入。
// 没有 Math.random，不需要 alignRandom。
// 时钟是 (performance.now() - born) / 1000，born 在挂载时取，上游的第一滴雨在挂载后 500ms 落下（setTimeout）：
// 起点是组件自己的第一帧：第一次检查时包一层 requestAnimationFrame，把画布量过尺寸（build 写上 width 属性）之后请求的第一个回调标出来，
// ready 在这一帧跑完后为真，用 1ms 切片推进，两边的 rAF 帧格对齐。
// upstreamCss：a11y-adjustments.json 里记录的暗色文字光晕（水底色 #06201f 的 text-shadow：标题 3 层 5px 加 3 层 12px，
// 说明文字和幽灵链接 12 层 5px 加 8 层 12px）套到上游上，只命中这三个元素。
const HALO_HEADING = '0 0 5px #06201f, 0 0 5px #06201f, 0 0 5px #06201f, 0 0 12px #06201f, 0 0 12px #06201f, 0 0 12px #06201f'
const HALO_TEXT = `${Array.from({ length: 12 }).fill('0 0 5px #06201f').join(', ')}, ${Array.from({ length: 8 }).fill('0 0 12px #06201f').join(', ')}`

export const options = defineStepOptions({
  box: { height: 560 },
  earlyBox: true,
  upstreamCss: `
    html.dark .preview-surface h2 { text-shadow: ${HALO_HEADING} !important; }
    html.dark .preview-surface p { text-shadow: ${HALO_TEXT} !important; }
    html.dark .preview-surface a[href="#pools"] { text-shadow: ${HALO_TEXT} !important; }
  `,
  syncStart: {
    sliceMs: 1,
    ready: async ({ page }) => {
      await page.evaluate(() => {
        const w = window as unknown as { __causticsHook?: boolean, __causticsFirst?: number | null }
        if (w.__causticsHook)
          return
        w.__causticsHook = true
        const original = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = (callback) => {
          const mark = w.__causticsFirst === undefined && !!document.querySelector('canvas[width]')
          if (mark)
            w.__causticsFirst = null
          return original((time) => {
            if (mark)
              w.__causticsFirst = time
            callback(time)
          })
        }
      })
      return (await page.evaluate(() => (window as unknown as { __causticsFirst?: number | null }).__causticsFirst ?? null)) !== null
    },
  },
})

const canvas = (root: Locator): Locator => root.locator('canvas')

async function point(root: Locator, fx: number, fy: number): Promise<{ x: number, y: number }> {
  const box = await canvas(root).boundingBox()
  if (!box)
    throw new Error('找不到画布')
  return { x: box.x + box.width * fx, y: box.y + box.height * fy }
}

// 每次移动之间假时钟走一帧（16ms）。
function sweep(from: [number, number], to: [number, number], frames = 8) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const a = await point(root, from[0], from[1])
    const b = await point(root, to[0], to[1])
    await page.mouse.move(a.x, a.y)
    await advanceClock(page, 16)
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(a.x + ((b.x - a.x) * i) / frames, a.y + ((b.y - a.y) * i) / frames)
      await advanceClock(page, 16)
    }
  }
}

function click(fx: number, fy: number) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const p = await point(root, fx, fy)
    await page.mouse.move(p.x, p.y)
    await advanceClock(page, 16)
    await page.mouse.down()
    await advanceClock(page, 16)
    await page.mouse.up()
  }
}

const link = (root: Locator, name: string): Locator => root.getByRole('link', { name, exact: true })

function hoverLink(name: string) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const box = await link(root, name).boundingBox()
    if (!box)
      throw new Error(`找不到链接 ${name}`)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await advanceClock(page, 16)
  }
}

function focusLink(name: string) {
  return async ({ page, root }: StepContext): Promise<void> => {
    await link(root, name).focus()
    // locator.focus() 不触发 :focus-visible，按一个无害的键。
    await page.keyboard.press('Shift')
    await advanceClock(page, 16)
  }
}

// 时间都从第一帧算起。
export default defineSteps([
  // 第一滴雨在挂载后 500ms 落下，之后 4 秒里环向外扩散（240px/s）。
  // 环的位置对时间很敏感：born 和那个 500ms 定时器都在挂载时起算，上游懒挂载（第一帧前约 4ms）和我们水合后挂载（第一帧前约 15ms）
  // 差约 11ms，环边差 2–3px，暗色里亮环最明显（0.6–2.5%，亮色 0.00%）。实验：临时把我们的 born 和定时器各加 11–14ms，
  // first-drop 从 2.53% 降到 1.02 / 0.75 / 0.64%，ring-spreading 以及之后各步从 0.43% 回到 0.00%（已还原，组件保持上游的计时）。
  // 所以环刚落下时的中途帧只记录，环扩散开之后的帧仍是 strict。
  // 同一个 11ms 也是 ring-spreading（0.3–0.55%）、hover-settled / click / focus-ghost（0.01–0.07%，只在细焦散线的边缘，
  // 1–16ms 的探针步骤数字不变，所以不是帧格相位）的残差：加了偏移的实验里它们全部回到 0.00%。
  // 暗色里亮线对比强，亮色里全部 0.00%。
  { name: 'first-drop', advance: 900, check: 'info' },
  { name: 'ring-spreading', advance: 1500 },
  // 环散尽后只剩焦散随时间漂移。
  { name: 'rest', advance: 5000 },
  { name: 'drift', advance: 2500 },
  // 指针进入并划过：快速划过会留下一串小环。
  { name: 'hover', run: sweep([0.15, 0.2], [0.85, 0.2]), advance: 100 },
  { name: 'hover-settled', advance: 6000 },
  // 点一下水面：落下一个大环。
  { name: 'click', run: click(0.3, 0.8), advance: 300 },
  { name: 'click-mid', advance: 1200 },
  { name: 'click-settled', advance: 6000 },
  // 点在按钮上：不落环。
  { name: 'hover-primary', run: hoverLink('Book a lane'), advance: 400 },
  { name: 'click-on-button', run: async ({ page }) => {
    await page.mouse.down()
    await advanceClock(page, 16)
    await page.mouse.up()
  }, advance: 300 },
  { name: 'hover-ghost', run: hoverLink('Find a pool'), advance: 400 },
  { name: 'focus-primary', run: focusLink('Book a lane'), advance: 300 },
  { name: 'focus-ghost', run: focusLink('Find a pool'), advance: 300 },
  // 指针移出：只是把手收起，画面不变。
  { name: 'leave', run: async ({ page }) => {
    await page.mouse.move(1100, 700)
  }, advance: 6000 },
])
