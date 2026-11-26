/**
 * 一致性对比（FR-9）：上游线上演示和我们的演示逐个截图比较，并对我们的演示做 a11y 扫描。
 *
 *   pnpm parity [slug ...] [--scheme light|dark] [--chrome] [--upstream <origin>]
 *   pnpm parity --steps [slug ...] [--scheme light|dark] [--upstream <origin>]
 *
 * - 不传 slug 时对比所有已移植的组件（registry 里的 registry:component 条目）。
 * - --chrome 另外对首页、安装页和一个组件页整页做 a11y 扫描（检查文档站自己的界面）。
 * - 需要先 pnpm build，脚本直接读 apps/docs/dist。结果写到 parity-out/。
 *
 * 为了让两边截到同一时刻：
 * - 1280×720 视口、deviceScaleFactor 1、prefers-reduced-motion: reduce；
 * - Playwright 的假时钟从同一个时间点开始，页面加载完后快进到同一个时间点并暂停；
 * - Math.random 换成固定种子的伪随机数；
 * - 演示容器挪到页面左上角，固定成 720×400、内边距 32px、居中、纯色底，两边几何完全一样。
 * --steps：交互步骤对比（T9b），只跑步骤，不跑上面的静止截图。
 * - 每个组件一个 scripts/parity/steps/<slug>.ts，export default 一个步骤数组（类型和辅助函数在 step.ts）。
 * - 不传 slug 时跑所有“有 steps 文件且已移植”的组件；明确指定的 slug 没有 steps 文件会报错。
 * - 和静止截图不同：reducedMotion 是 no-preference（要看真实动效），页面加载后暂停假时钟，
 *   每个步骤依次执行 run、假时钟快进 advance 毫秒、截图（animations: 'disabled'），上游和我们逐步比较。
 *   假时钟只驱动 rAF 和定时器，CSS 过渡/动画不受它控制，截图时被直接跳到结束，所以比的是 rAF 帧和停下来的状态。
 * - 步骤分 strict（默认，超限失败）和 info（动画中途帧，只记录）；strict 步骤超限整个运行退出码为 1。
 * - 图片写到 parity-out/<slug>/steps/<配色>-<序号>-<步骤名>-{upstream,ours,diff,side}.png，报告写进 report.md / report.json
 *   （会覆盖同目录下静止截图的报告）。
 *
 * 实在对不齐的组件写进 registry/parity-exceptions.json，改为人工核对。
 * 核实过的 a11y 误报写进 registry/a11y-false-positives.json（写明规则、原因、日期），只跳过那几条规则。
 */
import type { BrowserContext } from 'playwright'
import type { A11yFalsePositives, A11yViolation, ComponentResult, ParityExceptions, Scheme } from './report.ts'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'
import AxeBuilder from '@axe-core/playwright'
import { SITE_BASE } from '../../apps/docs/site.config.ts'
import { compareImages, sideBySide } from './image.ts'
import { capture, launch, SELECTORS, VIEWPORT, viewportFor } from './page.ts'
import { checkExceptions, checkFalsePositives, formatReport, judge } from './report.ts'
import { serveDist } from './serve.ts'
import { formatStepsReport, selectStepSlugs, stepsFailed } from './steps-report.ts'
import { listStepFiles, loadSteps, randomFor, runSteps, stepBox } from './steps-run.ts'

const ROOT = resolve(import.meta.dirname, '../..')
/** 有 syncStart 的组件，静止截图在挂载后推进多少假毫秒。 */
const STATIC_SYNC_MS = 3000
const DIST = resolve(ROOT, 'apps/docs/dist')
const OUT = resolve(ROOT, 'parity-out')

async function scanA11y(context: BrowserContext, url: string, include?: string, exclude: string[] = []): Promise<A11yViolation[]> {
  const page = await context.newPage()
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 60_000 })
    let builder = new AxeBuilder({ page })
    // 扫单个组件时只看演示区；整页扫描文档站界面时跳过演示区（演示由各组件自己的扫描负责）。
    builder = include ? builder.include(include) : builder.exclude('.stage').exclude('.spot-stage')
    for (const selector of exclude)
      builder = builder.exclude(`${include ?? ''} ${selector}`.trim())
    const { violations } = await builder.analyze()
    return violations.map(v => ({ id: v.id, impact: v.impact ?? 'unknown', help: v.help, nodes: v.nodes.length, samples: v.nodes.slice(0, 3).map(node => node.target.join(' ')) }))
  }
  finally {
    await page.close()
  }
}

interface Catalog { categories: Array<{ slug: string, items: string[] }> }

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T
}

async function mainSteps(slugs: string[], schemes: Scheme[], upstreamOrigin: string, categoryOf: Map<string, string>): Promise<void> {
  mkdirSync(OUT, { recursive: true })
  const server = await serveDist(DIST, SITE_BASE)
  const browser = await launch()
  let failed = false
  try {
    const judged = await runSteps({
      browser,
      out: OUT,
      slugs,
      schemes,
      upstreamUrl: slug => `${upstreamOrigin}/docs/${categoryOf.get(slug)}/${slug}`,
      oursUrl: slug => `${server.origin}${SITE_BASE}en/docs/${categoryOf.get(slug)}/${slug}/`,
      log: line => process.stdout.write(`${line}\n`),
    })
    failed = stepsFailed(judged)
    const report = formatStepsReport(judged)
    writeFileSync(join(OUT, 'report.md'), report)
    writeFileSync(join(OUT, 'report.json'), `${JSON.stringify({ steps: judged }, null, 2)}\n`)
    process.stdout.write(`\n${report}\n截图和报告在 parity-out/\n`)
  }
  finally {
    await browser.close()
    await server.close()
  }
  if (failed)
    process.exit(1)
}

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  const valueOf = (flag: string): string | undefined => {
    const i = args.indexOf(flag)
    return i >= 0 ? args[i + 1] : undefined
  }
  const flagValues = new Set(['--scheme', '--upstream'].map(valueOf).filter(Boolean))
  const upstreamOrigin = valueOf('--upstream') ?? 'https://kokonutui.com'
  const schemeArg = valueOf('--scheme')
  const schemes: Scheme[] = schemeArg === 'light' || schemeArg === 'dark' ? [schemeArg] : ['light', 'dark']

  const catalog = readJson<Catalog>(resolve(ROOT, 'apps/docs/content/catalog.json'))
  const categoryOf = new Map(catalog.categories.flatMap(c => c.items.map(slug => [slug, c.slug] as const)))
  const exceptionsFile = resolve(ROOT, 'registry/parity-exceptions.json')
  const exceptions: ParityExceptions = existsSync(exceptionsFile) ? readJson(exceptionsFile) : {}
  const falsePositivesFile = resolve(ROOT, 'registry/a11y-false-positives.json')
  const falsePositives: A11yFalsePositives = existsSync(falsePositivesFile) ? readJson(falsePositivesFile) : {}
  const known = new Set(categoryOf.keys())
  const exceptionErrors = [...checkExceptions(exceptions, known), ...checkFalsePositives(falsePositives, known)]

  const ported = readJson<{ items: Array<{ name: string, type: string }> }>(resolve(ROOT, 'registry/registry.json'))
    .items
    .filter(item => item.type === 'registry:component')
    .map(item => item.name)
  const requested = args.filter(arg => !arg.startsWith('--') && !flagValues.has(arg))
  const stepsMode = args.includes('--steps')
  const selection = stepsMode ? selectStepSlugs(requested, listStepFiles(), ported) : undefined
  if (selection?.errors.length) {
    for (const error of selection.errors)
      console.error(error)
    process.exit(1)
  }
  const slugs = selection ? selection.slugs : requested.length ? requested : ported
  const unknown = slugs.filter(slug => !categoryOf.has(slug))
  if (unknown.length) {
    console.error(`不认识的组件：${unknown.join('、')}`)
    process.exit(1)
  }
  if (!existsSync(join(DIST, 'index.html'))) {
    console.error('没有找到 apps/docs/dist，先运行 pnpm build')
    process.exit(1)
  }
  if (stepsMode) {
    if (slugs.length === 0) {
      process.stdout.write('没有“有 steps 文件且已移植”的组件\n')
      return
    }
    await mainSteps(slugs, schemes, upstreamOrigin, categoryOf)
    return
  }
  if (slugs.length === 0 && !args.includes('--chrome')) {
    process.stdout.write('还没有已移植的组件，没有可对比的；可以指定 slug，或加 --chrome 只扫描文档站界面\n')
    return
  }

  rmSync(OUT, { recursive: true, force: true })
  mkdirSync(OUT, { recursive: true })
  const server = await serveDist(DIST, SITE_BASE)
  const browser = await launch()
  const ours = (path: string): string => `${server.origin}${SITE_BASE}en/${path}`
  let failed = exceptionErrors.length > 0

  try {
    const results: ComponentResult[] = []
    const stepSlugs = new Set(listStepFiles())
    for (const slug of slugs) {
      const category = categoryOf.get(slug)!
      const result: ComponentResult = { slug, schemes: {}, a11y: [] }
      // 步骤文件里的选项对静止截图也生效：repaint 照用；有 syncStart 的（自动播放、循环的组件）加载期间暂停假时钟，
      // 两边在同一假时刻挂载，再一起推进 STATIC_SYNC_MS 截图，不受各自加载快慢影响。
      const stepOptions = stepSlugs.has(slug) ? (await loadSteps(slug)).options : {}
      const open = { repaint: stepOptions.repaint, syncStart: !!stepOptions.syncStart, advanceMs: stepOptions.syncStart ? (stepOptions.syncStart.staticMs ?? STATIC_SYNC_MS) : 0, box: stepBox(stepOptions), earlyBox: stepOptions.earlyBox }
      for (const scheme of schemes) {
        const context = await browser.newContext({ viewport: viewportFor(open.box), deviceScaleFactor: 1, colorScheme: scheme, reducedMotion: 'reduce', locale: 'en-US' })
        try {
          const upstream = await capture(context, `${upstreamOrigin}/docs/${category}/${slug}`, SELECTORS.upstream, scheme, { ...open, css: stepOptions.upstreamCss, ...randomFor(stepOptions, 'upstream') })
          const mine = await capture(context, ours(`docs/${category}/${slug}/`), SELECTORS.ours, scheme, { ...open, ...randomFor(stepOptions, 'ours') })
          const compared = compareImages(upstream, mine)
          const dir = join(OUT, slug)
          mkdirSync(dir, { recursive: true })
          writeFileSync(join(dir, `${scheme}-upstream.png`), upstream)
          writeFileSync(join(dir, `${scheme}-ours.png`), mine)
          writeFileSync(join(dir, `${scheme}-diff.png`), compared.diffPng)
          writeFileSync(join(dir, `${scheme}-side.png`), sideBySide([upstream, mine, compared.diffPng]))
          result.schemes[scheme] = compared.diffRatio
        }
        catch (error) {
          result.schemes[scheme] = error instanceof Error ? error.message : String(error)
        }
        finally {
          await context.close()
        }
      }
      const context = await browser.newContext({ viewport: VIEWPORT, locale: 'en-US' })
      try {
        result.a11y = await scanA11y(context, ours(`docs/${category}/${slug}/`), SELECTORS.ours, falsePositives[slug]?.exclude)
      }
      finally {
        await context.close()
      }
      results.push(result)
      process.stdout.write(`${slug}：${schemes.map(s => `${s} ${typeof result.schemes[s] === 'number' ? `${((result.schemes[s] as number) * 100).toFixed(2)}%` : '出错'}`).join('，')}\n`)
    }

    const judged = results.map(result => judge(result, exceptions, undefined, falsePositives))
    failed ||= judged.some(item => item.verdict === 'fail')
    let report = formatReport(judged)

    if (args.includes('--chrome')) {
      const first = catalog.categories[0]!
      const pages = ['', 'docs/installation/', `docs/${first.slug}/${first.items[0]}/`]
      const lines = ['', '## 文档站界面 a11y', '']
      for (const scheme of schemes) {
        const context = await browser.newContext({ viewport: VIEWPORT, colorScheme: scheme, locale: 'en-US' })
        try {
          for (const path of pages) {
            const violations = await scanA11y(context, ours(path))
            const blocking = violations.filter(v => v.impact === 'serious' || v.impact === 'critical')
            failed ||= blocking.length > 0
            lines.push(`- ${scheme} /en/${path}：${violations.length ? violations.map(v => `${v.impact}:${v.id}（${v.nodes}，如 ${v.samples.join(' / ')}）`).join('，') : '无问题'}`)
          }
        }
        finally {
          await context.close()
        }
      }
      report += `${lines.join('\n')}\n`
    }

    if (exceptionErrors.length)
      report += `\n## 例外清单的问题\n\n${exceptionErrors.map(e => `- ${e}`).join('\n')}\n`
    writeFileSync(join(OUT, 'report.md'), report)
    writeFileSync(join(OUT, 'report.json'), `${JSON.stringify(judged, null, 2)}\n`)
    process.stdout.write(`\n${report}\n截图和报告在 parity-out/\n`)
  }
  finally {
    await browser.close()
    await server.close()
  }
  if (failed)
    process.exit(1)
}

if (import.meta.filename === process.argv[1]) {
  main().catch((error) => {
    console.error(error)
    process.exit(1)
  })
}
