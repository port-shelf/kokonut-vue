/** 两种模式（静止截图、交互步骤）共用的页面准备：启动浏览器、假时钟、固定随机数、统一的 720×400 演示容器。 */
import type { Buffer } from 'node:buffer'
import type { Browser, BrowserContext, Page } from 'playwright'
import type { Scheme } from './report.ts'
import { chromium } from 'playwright'
import { advanceClock } from './step.ts'

export const VIEWPORT = { width: 1280, height: 720 }
/** box 的最大高度。比视口高的 box 会让这一个组件的视口加高到同样高度（见 viewportFor）。 */
export const MAX_BOX_HEIGHT = 960

/** 视口：默认 1280×720；box 比 720 高时把视口加高到 box 的高度，否则截图会被视口裁掉。 */
export function viewportFor(box: { height: number } = { height: 0 }): { width: number, height: number } {
  return { width: VIEWPORT.width, height: Math.max(VIEWPORT.height, box.height) }
}
export const BOX = { width: 720, height: 400 }
export const START = Date.parse('2026-01-01T00:00:00Z')
/** 加载完后统一快进到的时刻（假时钟），要比页面加载用的时间长。 */
export const SETTLE_AT = START + 30_000
/** 快进到 SETTLE_AT 之后再逐帧推进的帧数（每帧 16ms），见 openDemo。 */
const SETTLE_FRAMES = 4
const BACKGROUND: Record<Scheme, string> = { light: '#ffffff', dark: '#000000' }

/** 两边的演示容器：上游是 Preview 组件里的 .preview-surface，我们是组件页的 .stage。 */
export const SELECTORS = { upstream: '.preview-surface', ours: '.stage' }

/** 整页截图时（见 steps 的 capture: 'viewport'）加在 <html> 上的类名。 */
export const VIEWPORT_CLASS = 'parity-viewport'
/** 页面本来就有的 body 子元素带上这个属性，整页截图时把它们藏起来，只留演示容器和之后新增的浮层。 */
const PAGE_ATTR = 'data-parity-page'

/** 上游站点加载的统计脚本：它也会调 Math.random，而且早晚不定，见 StepOptions.alignRandom。 */
export const ANALYTICS = ['**/static.cloudflareinsights.com/**', '**/cdn-cgi/rum**']

const SEEDED_RANDOM = `(() => {
  let seed = 0x2F6B
  Math.random = () => {
    seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
})()`

export interface BoxSize { width: number, height: number }

export function boxCss(selector: string, scheme: Scheme, box: BoxSize = BOX): string {
  return `${selector} {
    position: fixed !important; inset: 0 auto auto 0 !important; z-index: 2147483647 !important;
    width: ${box.width}px !important; height: ${box.height}px !important; min-height: 0 !important;
    margin: 0 !important; padding: 32px !important; box-sizing: border-box !important; border: 0 !important;
    display: flex !important; align-items: center !important; justify-content: center !important;
    background: ${BACKGROUND[scheme]} !important; overflow: hidden !important; transform: none !important;
  }
  html.${VIEWPORT_CLASS}, html.${VIEWPORT_CLASS} body { background: ${BACKGROUND[scheme]} !important; }
  html.${VIEWPORT_CLASS} body > [${PAGE_ATTR}] { visibility: hidden !important; }
  html.${VIEWPORT_CLASS} ${selector} { visibility: visible !important; z-index: auto !important; }`
}

export async function launch(): Promise<Browser> {
  try {
    return await chromium.launch()
  }
  catch {
    // 没下载 Playwright 自带的 Chromium 时，用本机装的 Chrome。CI 里先运行 pnpm exec playwright install chromium。
    return await chromium.launch({ channel: 'chrome' })
  }
}

export interface OpenDemoOptions {
  /**
   * 同步起点（steps 文件的 options.syncStart）：假时钟在导航前就暂停，加载期间不走假时间，
   * 也不快进到 SETTLE_AT；之后由调用方一点点推进假时钟直到组件就绪。
   */
  syncStart?: boolean
  /** 加载完后隐藏再显示演示容器，见 StepOptions.repaint。 */
  repaint?: boolean
  /** 演示容器的尺寸，默认 BOX；见 StepOptions.box。 */
  box?: BoxSize
  /** 加载完后额外注入的样式（只给上游传，见 StepOptions.upstreamCss）。 */
  css?: string
  /** 页面一开始解析就套上盒子，见 StepOptions.earlyBox。 */
  earlyBox?: boolean
  /** 页面脚本运行前先空取几个随机数（只给我们这边传，见 StepOptions.alignRandom）。 */
  randomSkip?: number
  /** 拦掉这些地址的请求（只给上游传，见 StepOptions.alignRandom）。 */
  block?: string[]
}

/**
 * 把演示容器隐藏一下再显示，让两边都从一次全新的绘制开始（只在 repaint 选项打开时做，见 StepOptions.repaint）。
 * 上游的懒加载演示会留下光栅化状态：card-flip 正面那层 translateZ 的文字比全新绘制低 1px，
 * 隐藏再显示之后上游和我们完全一致（同一份 DOM 在两边页面里也一致）。
 */
async function repaint(page: Page, selector: string): Promise<void> {
  await page.evaluate(s => (document.querySelector(s) as HTMLElement).style.setProperty('display', 'none', 'important'), selector)
  await page.waitForTimeout(50)
  await page.evaluate(s => (document.querySelector(s) as HTMLElement).style.removeProperty('display'), selector)
  await page.waitForTimeout(50)
}

/**
 * 套上盒子后容器尺寸变了，组件的 ResizeObserver 回调要等浏览器下一次真实渲染才送达；截图抢在它前面时，
 * 用 ResizeObserver 量容器的组件还停在旧尺寸的位置（例：toolbar 偶尔偏 17px）。
 * 同一次渲染里各个观察者按创建顺序送达，这里新建的一个最后送达，等到它就说明页面里的回调都跑过了，不靠等时间。
 */
async function resizeDelivered(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((resolve) => {
    const observer = new ResizeObserver(() => {
      observer.disconnect()
      resolve()
    })
    observer.observe(document.documentElement)
  }))
}

/** 上游站点偶尔很慢或连不上；这类错误（网络超时、加载超过快进点）换一个新页面重试。 */
const RETRYABLE = /Timeout \d+ms exceeded|net::ERR_|超过了快进点/
const ATTEMPTS = 3

/** 打开演示页：假时钟在加载前装好，加载完等字体和容器，套上统一的盒子，再快进到 SETTLE_AT 暂停（syncStart 时不快进，见 OpenDemoOptions）。 */
export async function openDemo(context: BrowserContext, url: string, selector: string, scheme: Scheme, options: OpenDemoOptions = {}): Promise<Page> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await openDemoOnce(context, url, selector, scheme, options)
    }
    catch (error) {
      if (attempt >= ATTEMPTS || !RETRYABLE.test(error instanceof Error ? error.message : String(error)))
        throw error
    }
  }
}

async function openDemoOnce(context: BrowserContext, url: string, selector: string, scheme: Scheme, { syncStart = false, repaint: shouldRepaint = false, box = BOX, css, earlyBox = false, randomSkip = 0, block = [] }: OpenDemoOptions): Promise<Page> {
  const page = await context.newPage()
  try {
    await page.clock.install({ time: START })
    if (syncStart)
      await page.clock.pauseAt(START + 1)
    await page.addInitScript(SEEDED_RANDOM)
    if (randomSkip > 0) {
      await page.addInitScript((n) => {
        for (let i = 0; i < n; i++)
          Math.random()
      }, randomSkip)
    }
    for (const pattern of block)
      await page.route(pattern, route => route.abort())
    if (earlyBox) {
      // 初始化脚本运行时 document.documentElement 还是 null：等解析器建出 <head> 再插样式，仍早于页面脚本执行。
      await page.addInitScript((content) => {
        const observer = new MutationObserver(() => {
          if (!document.head)
            return
          observer.disconnect()
          const style = document.createElement('style')
          style.textContent = content
          document.head.appendChild(style)
        })
        observer.observe(document, { childList: true, subtree: true })
      }, boxCss(selector, scheme, box))
    }
    const response = await page.goto(url, { waitUntil: 'networkidle', timeout: 60_000 })
    if (!response?.ok())
      throw new Error(`${url} 返回 ${response?.status()}`)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForSelector(selector, { state: 'attached' })
    const now = await page.evaluate(() => Date.now())
    if (!syncStart && now >= SETTLE_AT)
      throw new Error(`页面加载用了 ${now - START}ms（假时钟），超过了快进点，调大 SETTLE_AT`)
    await page.addStyleTag({ content: boxCss(selector, scheme, box) })
    if (css)
      await page.addStyleTag({ content: css })
    await resizeDelivered(page)
    if (shouldRepaint)
      await repaint(page, selector)
    await page.evaluate((attr) => {
      for (const child of document.body.children)
        child.setAttribute(attr, '')
    }, PAGE_ATTR)
    if (!syncStart) {
      await page.clock.pauseAt(SETTLE_AT)
      // pauseAt 跳过去时每个到期的计时器只触发一次，回调里新排的 rAF（比如“隔两帧再开始过渡”）不会跟着跑。
      // 再逐帧推进几帧，让这类连环 rAF 走完。
      for (let i = 0; i < SETTLE_FRAMES; i++)
        await page.clock.runFor(16)
    }
    return page
  }
  catch (error) {
    await page.close()
    throw error
  }
}

/** 时钟暂停加载时，上游的懒加载演示要推进假时钟才会挂载：按 50ms 切片推进，直到演示容器里出现文字或图形。 */
async function advanceUntilMounted(page: Page, selector: string, maxMs = 10_000): Promise<void> {
  for (let waited = 0; waited <= maxMs; waited += 50) {
    const mounted = await page.evaluate((s) => {
      const root = document.querySelector(s) as HTMLElement | null
      return !!root && (root.textContent?.trim() || !!root.querySelector('svg, canvas, img, video'))
    }, selector)
    if (mounted)
      return
    await page.clock.runFor(50)
  }
  throw new Error(`演示在 ${maxMs}ms（假时钟）内没有挂载`)
}

/**
 * 记下页面里还没完成的图片请求。静止截图在上游懒挂载之后才开始数：组件挂载后才用 new Image() 请求的远程照片（例：rain-glass-background），
 * 上游挂载时才开始加载，我们的页面一水合就加载完了；不等它，截到的上游是没有照片的样子。
 */
function trackImages(page: Page): { settled: (maxMs?: number) => Promise<void> } {
  const pending = new Set<unknown>()
  page.on('request', (request) => {
    if (request.resourceType() === 'image')
      pending.add(request)
  })
  const done = (request: unknown): void => {
    pending.delete(request)
  }
  page.on('requestfinished', done)
  page.on('requestfailed', done)
  return {
    async settled(maxMs = 20_000) {
      for (let waited = 0; pending.size > 0; waited += 100) {
        if (waited >= maxMs)
          throw new Error(`还有 ${pending.size} 个图片请求在 ${maxMs}ms 内没完成`)
        await page.waitForTimeout(100)
      }
    },
  }
}

/** 静止截图同步挂载后等多少真实毫秒（见 capture）。 */
const MOUNT_SETTLE_REAL_MS = 500
const FINISH_REAL_MS = 600

/**
 * 同步起点的静止截图前，把有终点的 Web Animations 走完，再等一段真实时间让结束回调写入最终值。
 * 假时钟停着时 motion 的透明度、模糊等进场动画会停在起点；截图的 animations: 'disabled' 虽然把它们跳到终点，
 * 但上游（motion/react）要在结束回调里才写最终值，于是上游截到的还是 opacity 0（例：ai-tool-calls 的回答、ai-diff-review 后面几行，
 * 探针确认 14 个 opacity/filter 动画停在 running，finish 后回答变为 opacity 1）。和步骤里的 finishAnimations 一样，只是不再推进假时钟，静止截图的时刻不变。
 */
async function finishEntrances(page: Page): Promise<void> {
  await page.evaluate(() => document.getAnimations().forEach((animation) => {
    if (Number.isFinite(animation.effect?.getComputedTiming().endTime))
      animation.finish()
  }))
  await page.waitForTimeout(FINISH_REAL_MS)
  // motion 的帧循环走 rAF（受假时钟控制），要再走一帧才把结束值写到元素上。
  await advanceClock(page, 50)
}

export interface CaptureOptions extends OpenDemoOptions {
  /** 打开后再按 50ms 切片推进多少假毫秒才截图（配合 syncStart：两边在同一假时刻挂载，推进同样的时长就停在循环的同一位置）。 */
  advanceMs?: number
}

export async function capture(context: BrowserContext, url: string, selector: string, scheme: Scheme, { advanceMs = 0, ...options }: CaptureOptions = {}): Promise<Buffer> {
  const page = await openDemo(context, url, selector, scheme, options)
  try {
    if (options.syncStart) {
      const images = trackImages(page)
      await advanceUntilMounted(page, selector)
      // 挂载后假时钟停着，等一段真实时间让 React 的调度（MessageChannel，不受假时钟控制）把 effect 跑完，
      // 组件的定时器就都从挂载这一刻开始计时；否则上游的 effect 晚于我们注册，循环位置对不上。
      await page.waitForTimeout(MOUNT_SETTLE_REAL_MS)
      await images.settled()
    }
    // 切片之间让真实事件循环转一下（见 advanceClock），同上。
    await advanceClock(page, advanceMs)
    if (options.syncStart)
      await finishEntrances(page)
    return await page.screenshot({ clip: { x: 0, y: 0, ...(options.box ?? BOX) }, animations: 'disabled', caret: 'hide' })
  }
  finally {
    await page.close()
  }
}
