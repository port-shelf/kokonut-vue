/** 两种模式（静止截图、交互步骤）共用的页面准备：启动浏览器、假时钟、固定随机数、统一的 720×400 演示容器。 */
import type { Buffer } from 'node:buffer'
import type { Browser, BrowserContext, Page } from 'playwright'
import type { Scheme } from './report.ts'
import { chromium } from 'playwright'

export const VIEWPORT = { width: 1280, height: 720 }
export const BOX = { width: 720, height: 400 }
export const START = Date.parse('2026-01-01T00:00:00Z')
/** 加载完后统一快进到的时刻（假时钟），要比页面加载用的时间长。 */
export const SETTLE_AT = START + 15_000
/** 快进到 SETTLE_AT 之后再逐帧推进的帧数（每帧 16ms），见 openDemo。 */
const SETTLE_FRAMES = 4
const BACKGROUND: Record<Scheme, string> = { light: '#ffffff', dark: '#000000' }

/** 两边的演示容器：上游是 Preview 组件里的 .preview-surface，我们是组件页的 .stage。 */
export const SELECTORS = { upstream: '.preview-surface', ours: '.stage' }

/** 整页截图时（见 steps 的 capture: 'viewport'）加在 <html> 上的类名。 */
export const VIEWPORT_CLASS = 'parity-viewport'
/** 页面本来就有的 body 子元素带上这个属性，整页截图时把它们藏起来，只留演示容器和之后新增的浮层。 */
const PAGE_ATTR = 'data-parity-page'

const SEEDED_RANDOM = `(() => {
  let seed = 0x2F6B
  Math.random = () => {
    seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
})()`

export function boxCss(selector: string, scheme: Scheme): string {
  return `${selector} {
    position: fixed !important; inset: 0 auto auto 0 !important; z-index: 2147483647 !important;
    width: ${BOX.width}px !important; height: ${BOX.height}px !important; min-height: 0 !important;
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
}

/** 打开演示页：假时钟在加载前装好，加载完等字体和容器，套上统一的盒子，再快进到 SETTLE_AT 暂停（syncStart 时不快进，见 OpenDemoOptions）。 */
export async function openDemo(context: BrowserContext, url: string, selector: string, scheme: Scheme, { syncStart = false }: OpenDemoOptions = {}): Promise<Page> {
  const page = await context.newPage()
  try {
    await page.clock.install({ time: START })
    if (syncStart)
      await page.clock.pauseAt(START + 1)
    await page.addInitScript(SEEDED_RANDOM)
    const response = await page.goto(url, { waitUntil: 'networkidle', timeout: 60_000 })
    if (!response?.ok())
      throw new Error(`${url} 返回 ${response?.status()}`)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForSelector(selector, { state: 'attached' })
    const now = await page.evaluate(() => Date.now())
    if (!syncStart && now >= SETTLE_AT)
      throw new Error(`页面加载用了 ${now - START}ms（假时钟），超过了快进点，调大 SETTLE_AT`)
    await page.addStyleTag({ content: boxCss(selector, scheme) })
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

export async function capture(context: BrowserContext, url: string, selector: string, scheme: Scheme): Promise<Buffer> {
  const page = await openDemo(context, url, selector, scheme)
  try {
    return await page.screenshot({ clip: { x: 0, y: 0, ...BOX }, animations: 'disabled', caret: 'hide' })
  }
  finally {
    await page.close()
  }
}
