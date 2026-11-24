import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// 演示的最小高度是 560（min-h-[560px]），默认 400 的容器会裁掉下面。
// 雨滴按挂载时量到的根元素宽高撒（rainDrop 用 width、height），所以 earlyBox：盒子样式在页面开始解析时就注入。
// alignRandom：上游站点的模块在组件第一次取随机数之前先取 2 个。探针量过：用 context 级的初始化脚本包住 Math.random（用 defineProperty 的 setter 接住页面脚本赋的种子函数），
// 上游组件取到的第一个值是种子序列的第 3 个（0.054000718…），所以我们空取 2 个；两边每一帧取随机数的次数和帧序号也逐帧一致（落雨每 3–4 帧一滴，每滴 4 个）。
// 每一帧都取随机数（落雨、滑动、分裂、挑雨滴），所以两边必须从同一个起点跑同样多的帧：
// 起点是组件自己的第一帧，用 1ms 切片推进。第一次检查时包一层 requestAnimationFrame。
// 上游是懒挂载的，钩子先装上，第一帧的回调里标记。我们的页面一水合组件就挂载，第一帧的 rAF 在钩子装上之前就请求过了，
// 钩子看到的第一个请求来自第一帧的末尾（画布此时已有 width），所以在请求时标记；
// 如果照 flow-field 那样在回调里标记，我们这边的起点会晚一帧：落雨的第一滴、之后每一滴都早一帧，每个雨滴的位置都差一个物理步长，
// 表现为 rest 约 0.05%、悬停按钮后 0.3%，落在个别正在滑动的雨滴上。改成上面的做法后全部步骤 0.00%。
// 挂载到第一帧的间隔两边差 12ms（上游约 4ms，我们 16ms），组件里没有按挂载时刻起算的量（没有 born），不影响画面。
// 远程图片（Unsplash）两边都要加载完：第一步先等组件自己加载完（用 new Image() 加载，完成后在根元素上写 data-loaded）。
// 擦拭只靠指针事件，和帧同步之后两边完全一致，所以擦拭中途和之后的步骤都是 strict。
// upstreamCss：a11y-adjustments.json 里记录的文字光晕（根元素底色的 text-shadow，两个模式都加）套到上游上：
// 标题 3 层 5px 加 3 层 12px；说明文字两个模式都是 16 加 12 层；幽灵链接两个模式都是 12 加 8 层。
const layers = (color: string, n5: number, n12: number): string => [...Array.from({ length: n5 }).fill(`0 0 5px ${color}`), ...Array.from({ length: n12 }).fill(`0 0 12px ${color}`)].join(', ')
const LIGHT = '#e4e4e7'
const DARK = '#18181b'

export const options = defineStepOptions({
  box: { height: 560 },
  earlyBox: true,
  alignRandom: { oursSkip: 2 },
  upstreamCss: `
    html:not(.dark) .preview-surface h2 { text-shadow: ${layers(LIGHT, 3, 3)} !important; }
    html.dark .preview-surface h2 { text-shadow: ${layers(DARK, 3, 3)} !important; }
    html:not(.dark) .preview-surface p { text-shadow: ${layers(LIGHT, 16, 12)} !important; }
    html.dark .preview-surface p { text-shadow: ${layers(DARK, 16, 12)} !important; }
    html:not(.dark) .preview-surface a[href="#cabins"] { text-shadow: ${layers(LIGHT, 12, 8)} !important; }
    html.dark .preview-surface a[href="#cabins"] { text-shadow: ${layers(DARK, 12, 8)} !important; }
  `,
  syncStart: {
    sliceMs: 1,
    ready: async ({ page, side }) => {
      await page.evaluate((ourSide) => {
        const w = window as unknown as { __rainHook?: boolean, __rainFirst?: number | null }
        if (w.__rainHook)
          return
        w.__rainHook = true
        const original = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = (callback) => {
          const mark = w.__rainFirst === undefined && !!document.querySelector('canvas[width]')
          if (mark)
            w.__rainFirst = null
          // 我们的页面一水合组件就挂载了，第一帧的 rAF 在钩子装上之前就请求过；钩子看到的第一个请求来自第一帧的末尾，
          // 这一刻第一帧刚跑完，直接标记。上游是懒挂载的，钩子先装上，第一帧的回调里标记。
          if (mark && ourSide)
            w.__rainFirst = performance.now()
          return original((time) => {
            if (mark && !ourSide)
              w.__rainFirst = time
            callback(time)
          })
        }
      }, side === 'ours')
      return (await page.evaluate(() => (window as unknown as { __rainFirst?: number | null }).__rainFirst ?? null)) !== null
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

// 照片加载完（组件自己加载，成功后在根元素上写 data-loaded），再等 400ms。
async function photoLoaded({ page, root }: StepContext): Promise<void> {
  await root.locator('canvas').first().waitFor()
  await page.waitForFunction(() => !!document.querySelector('[data-loaded="true"]'), undefined, { timeout: 30_000 })
  await page.waitForTimeout(400)
}

// 每次移动之间假时钟走一帧（16ms）。
function sweep(from: [number, number], to: [number, number], frames = 8, down = false) {
  return async ({ page, root }: StepContext): Promise<void> => {
    const a = await point(root, from[0], from[1])
    const b = await point(root, to[0], to[1])
    await page.mouse.move(a.x, a.y)
    await advanceClock(page, 16)
    if (down) {
      await page.mouse.down()
      await advanceClock(page, 16)
    }
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(a.x + ((b.x - a.x) * i) / frames, a.y + ((b.y - a.y) * i) / frames)
      await advanceClock(page, 16)
    }
    if (down)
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

export default defineSteps([
  { name: 'rest', run: photoLoaded, advance: 3000 },
  { name: 'rain-later', advance: 3000 },
  { name: 'hover', run: sweep([0.15, 0.2], [0.85, 0.2]), advance: 100 },
  { name: 'wipe-early', run: sweep([0.1, 0.3], [0.9, 0.3], 10, true), advance: 100 },
  { name: 'wipe-mid', advance: 1500 },
  { name: 'wipe-settled', advance: 8000 },
  { name: 'hover-primary', run: hoverLink('Find a weekend'), advance: 400 },
  // 点在按钮上：onDown 直接返回，不擦玻璃。
  { name: 'click-on-button', run: async ({ page }) => {
    await page.mouse.down()
    await advanceClock(page, 16)
    await page.mouse.up()
  }, advance: 300 },
  { name: 'hover-ghost', run: hoverLink('See the cabins'), advance: 400 },
  { name: 'focus-primary', run: focusLink('Find a weekend'), advance: 300 },
  { name: 'focus-ghost', run: focusLink('See the cabins'), advance: 300 },
  // 点在默认内容（说明文字）上：内容层不挡指针，这一下擦出一小块玻璃。
  { name: 'click-on-text', run: async (ctx) => {
    const box = await ctx.root.locator('p').boundingBox()
    if (!box)
      throw new Error('找不到说明文字')
    await ctx.page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2)
    await advanceClock(ctx.page, 16)
    await ctx.page.mouse.down()
    await advanceClock(ctx.page, 16)
    await ctx.page.mouse.up()
  }, advance: 300 },
  { name: 'leave', run: async ({ page }) => {
    await page.mouse.move(1100, 700)
  }, advance: 3000 },
])
