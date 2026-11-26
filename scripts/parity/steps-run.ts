/** pnpm parity --steps 的运行部分：两边各开一个页面，按顺序执行步骤并逐步截图比较。 */
import type { Buffer } from 'node:buffer'
import type { Browser, Page } from 'playwright'
import type { BoxSize } from './page.ts'
import type { Scheme } from './report.ts'
import type { Side, Step, StepOptions } from './step.ts'
import type { StepJudged, StepResult } from './steps-report.ts'
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { compareImages, sideBySide } from './image.ts'
import { ANALYTICS, BOX, openDemo, SELECTORS, VIEWPORT_CLASS, viewportFor } from './page.ts'
import { advanceClock, advanceUntilReady, createContext } from './step.ts'
import { judgeStep, stepImageBase, stepLimit, validateStepOptions, validateSteps } from './steps-report.ts'

export const STEPS_DIR = resolve(import.meta.dirname, 'steps')

/** 有 steps 文件的组件名。 */
export function listStepFiles(): string[] {
  return readdirSync(STEPS_DIR).filter(file => file.endsWith('.ts')).map(file => file.slice(0, -3)).sort()
}

export interface LoadedSteps { steps: Step[], options: StepOptions }

export async function loadSteps(slug: string): Promise<LoadedSteps> {
  const mod = await import(pathToFileURL(join(STEPS_DIR, `${slug}.ts`)).href) as { default?: unknown, options?: unknown }
  const errors = [...validateSteps(slug, mod.default), ...validateStepOptions(slug, mod.options)]
  if (errors.length)
    throw new Error(errors.join('\n'))
  return { steps: mod.default as Step[], options: (mod.options ?? {}) as StepOptions }
}

/** 步骤选项里的 box 只改高度，宽度固定，保证响应式布局两边一样。 */
export function stepBox(options: StepOptions): BoxSize {
  return { width: BOX.width, height: options.box?.height ?? BOX.height }
}

async function snap(page: Page, step: Step, box: BoxSize): Promise<Buffer> {
  const viewport = step.capture === 'viewport'
  if (viewport)
    await page.evaluate(cls => document.documentElement.classList.add(cls), VIEWPORT_CLASS)
  try {
    return await page.screenshot({
      ...(viewport ? {} : { clip: { x: 0, y: 0, ...box } }),
      animations: 'disabled',
      caret: 'hide',
    })
  }
  finally {
    if (viewport)
      await page.evaluate(cls => document.documentElement.classList.remove(cls), VIEWPORT_CLASS)
  }
}

/** alignRandom 选项落到某一侧的打开参数：上游拦统计脚本，我们空取随机数。 */
export function randomFor(options: StepOptions, side: Side): { randomSkip?: number, block?: string[] } {
  if (!options.alignRandom)
    return {}
  return side === 'upstream' ? { block: ANALYTICS } : { randomSkip: options.alignRandom.oursSkip }
}

/** 一侧的所有步骤：每步一张截图，某一步出错后后面的步骤状态不可信，都记成同一个错误。 */
async function playSide(browser: Browser, steps: Step[], options: StepOptions, url: string, side: Side, scheme: Scheme): Promise<Array<Buffer | string>> {
  const context = await browser.newContext({ viewport: viewportFor(stepBox(options)), deviceScaleFactor: 1, colorScheme: scheme, reducedMotion: 'no-preference', locale: 'en-US' })
  const shots: Array<Buffer | string> = []
  try {
    const sync = options.syncStart
    // 打开演示并走到同步起点；步骤标了 fresh 时关掉旧页面重新来一遍。
    const open = async (): Promise<{ page: Page, ctx: ReturnType<typeof createContext> }> => {
      const page = await openDemo(context, url, SELECTORS[side], scheme, { syncStart: !!sync, repaint: options.repaint, box: stepBox(options), css: side === 'upstream' ? options.upstreamCss : undefined, earlyBox: options.earlyBox, ...randomFor(options, side) })
      const ctx = createContext(page, page.locator(SELECTORS[side]).first(), side)
      if (sync) {
        try {
          await advanceUntilReady(() => sync.ready(ctx), ms => advanceClock(page, ms), { maxMs: sync.maxMs, sliceMs: sync.sliceMs })
        }
        catch (error) {
          throw new Error(`${side}：${error instanceof Error ? error.message : String(error)}`)
        }
      }
      return { page, ctx }
    }
    let { page, ctx } = await open()
    let broken: string | undefined
    for (const step of steps) {
      if (broken) {
        shots.push(broken)
        continue
      }
      try {
        if (step.fresh) {
          await page.close()
          ;({ page, ctx } = await open())
        }
        await step.run?.(ctx)
        if (step.advance)
          await advanceClock(page, step.advance)
        shots.push(await snap(page, step, stepBox(options)))
      }
      catch (error) {
        broken = `${side} 的步骤“${step.name}”出错：${error instanceof Error ? error.message.split('\n')[0] : String(error)}`
        shots.push(broken)
      }
    }
  }
  catch (error) {
    const message = `${side} 打开页面出错：${error instanceof Error ? error.message : String(error)}`
    while (shots.length < steps.length)
      shots.push(message)
  }
  finally {
    await context.close()
  }
  return shots
}

export interface StepsOptions {
  browser: Browser
  out: string
  slugs: string[]
  schemes: Scheme[]
  upstreamUrl: (slug: string) => string
  oursUrl: (slug: string) => string
  log: (line: string) => void
}

export async function runSteps({ browser, out, slugs, schemes, upstreamUrl, oursUrl, log }: StepsOptions): Promise<StepJudged[]> {
  const judged: StepJudged[] = []
  for (const slug of slugs) {
    const { steps, options } = await loadSteps(slug)
    const dir = join(out, slug, 'steps')
    rmSync(dir, { recursive: true, force: true })
    mkdirSync(dir, { recursive: true })
    for (const scheme of schemes) {
      const [upstream, ours] = [
        await playSide(browser, steps, options, upstreamUrl(slug), 'upstream', scheme),
        await playSide(browser, steps, options, oursUrl(slug), 'ours', scheme),
      ]
      steps.forEach((step, index) => {
        const base: Omit<StepResult, 'ratio'> = {
          slug,
          scheme,
          index,
          name: step.name,
          check: step.check ?? 'strict',
          capture: step.capture ?? 'box',
          advance: step.advance ?? 0,
          limit: stepLimit(step),
        }
        const [a, b] = [upstream[index]!, ours[index]!]
        let ratio: number | string
        if (typeof a === 'string' || typeof b === 'string') {
          ratio = [a, b].filter(item => typeof item === 'string').join('；')
        }
        else {
          const compared = compareImages(a, b)
          const file = join(dir, stepImageBase(scheme, index, step.name))
          writeFileSync(`${file}-upstream.png`, a)
          writeFileSync(`${file}-ours.png`, b)
          writeFileSync(`${file}-diff.png`, compared.diffPng)
          writeFileSync(`${file}-side.png`, sideBySide([a, b, compared.diffPng]))
          ratio = compared.diffRatio
        }
        const item = judgeStep({ ...base, ratio })
        judged.push(item)
        log(`${slug} ${scheme} #${index + 1} ${step.name} [${item.check}]：${typeof ratio === 'number' ? `${(ratio * 100).toFixed(2)}%` : '出错'} ${item.verdict}`)
      })
    }
  }
  return judged
}
