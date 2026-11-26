/** 交互步骤对比的校验、判定和报告（FR-9、T9b）。不碰浏览器，方便单测。 */
import type { Scheme } from './report.ts'
import type { Step } from './step.ts'
import { MAX_BOX_HEIGHT } from './page.ts'
import { DIFF_RATIO_LIMIT } from './report.ts'

/** 步骤名转成文件名用的片段：小写字母数字加连字符。 */
export function stepSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

/** 截图文件名（不含 -upstream.png 这类后缀），nn 是从 1 开始的两位序号。 */
export function stepImageBase(scheme: Scheme, index: number, name: string): string {
  return `${scheme}-${String(index + 1).padStart(2, '0')}-${stepSlug(name)}`
}

/** 检查一个步骤文件导出的内容，返回问题列表（空数组表示没问题）。 */
/** Step 允许的字段，见 step.ts。 */
const STEP_FIELDS = new Set(['name', 'run', 'advance', 'capture', 'check', 'limit', 'fresh'])

export function validateSteps(slug: string, steps: unknown): string[] {
  if (!Array.isArray(steps))
    return [`${slug}：steps 文件要 export default 一个步骤数组`]
  if (steps.length === 0)
    return [`${slug}：步骤数组是空的`]
  const errors: string[] = []
  const seen = new Set<string>()
  steps.forEach((raw, i) => {
    const step = raw as Partial<Step> | null
    const label = `${slug} 第 ${i + 1} 步`
    if (!step || typeof step !== 'object') {
      errors.push(`${label}：不是对象`)
      return
    }
    if (typeof step.name !== 'string' || !stepSlug(step.name)) {
      errors.push(`${label}：name 要有字母或数字`)
    }
    else {
      const key = stepSlug(step.name)
      if (seen.has(key))
        errors.push(`${label}：步骤名“${step.name}”重复（文件名片段 ${key}）`)
      seen.add(key)
    }
    // 拼错的字段（比如 info: true）会被悄悄忽略、按 strict 跑，所以不认识的字段直接报错。
    for (const field of Object.keys(step)) {
      if (!STEP_FIELDS.has(field))
        errors.push(`${label}：不认识的字段 ${field}（可用：${[...STEP_FIELDS].join('、')}）`)
    }
    if (step.run !== undefined && typeof step.run !== 'function')
      errors.push(`${label}：run 要是函数`)
    if (step.advance !== undefined && !(Number.isFinite(step.advance) && step.advance >= 0))
      errors.push(`${label}：advance 要是不小于 0 的数字`)
    if (step.capture !== undefined && step.capture !== 'box' && step.capture !== 'viewport')
      errors.push(`${label}：capture 只能是 'box' 或 'viewport'`)
    if (step.check !== undefined && step.check !== 'strict' && step.check !== 'info')
      errors.push(`${label}：check 只能是 'strict' 或 'info'`)
    if (step.limit !== undefined && !(Number.isFinite(step.limit) && step.limit > 0 && step.limit <= 1))
      errors.push(`${label}：limit 要在 0 到 1 之间`)
    if (step.fresh !== undefined && typeof step.fresh !== 'boolean')
      errors.push(`${label}：fresh 要是 true 或 false`)
    if (step.limit !== undefined && step.check === 'info')
      errors.push(`${label}：info 步骤不判定，不需要 limit`)
  })
  return errors
}

/** 检查步骤文件导出的 options，返回问题列表。 */
export function validateStepOptions(slug: string, options: unknown): string[] {
  if (options === undefined)
    return []
  if (!options || typeof options !== 'object' || Array.isArray(options))
    return [`${slug}：options 要是对象（用 defineStepOptions）`]
  const errors: string[] = []
  const record = options as Record<string, unknown>
  for (const key of Object.keys(record)) {
    if (key !== 'syncStart' && key !== 'repaint' && key !== 'box' && key !== 'upstreamCss' && key !== 'earlyBox' && key !== 'alignRandom')
      errors.push(`${slug}：options 里不认识的字段 ${key}（可用：syncStart、repaint、box、upstreamCss、earlyBox、alignRandom）`)
  }
  if (record.upstreamCss !== undefined && !(typeof record.upstreamCss === 'string' && record.upstreamCss.includes('.preview-surface')))
    errors.push(`${slug}：upstreamCss 要是字符串，选择器从 .preview-surface 出发`)
  if (record.repaint !== undefined && typeof record.repaint !== 'boolean')
    errors.push(`${slug}：repaint 要是 true 或 false`)
  if (record.earlyBox !== undefined && typeof record.earlyBox !== 'boolean')
    errors.push(`${slug}：earlyBox 要是 true 或 false`)
  if (record.alignRandom !== undefined) {
    const skip = (record.alignRandom as { oursSkip?: unknown } | null)?.oursSkip
    if (!(typeof skip === 'number' && Number.isInteger(skip) && skip >= 0))
      errors.push(`${slug}：alignRandom.oursSkip 要是非负整数`)
  }
  if (record.box !== undefined) {
    const height = (record.box as { height?: unknown } | null)?.height
    if (!(typeof height === 'number' && height >= 400 && height <= MAX_BOX_HEIGHT) || Object.keys(record.box as object).some(key => key !== 'height'))
      errors.push(`${slug}：box 只能是 { height }，高度在 400 到 ${MAX_BOX_HEIGHT} 之间`)
  }
  const sync = record.syncStart
  if (sync !== undefined) {
    if (!sync || typeof sync !== 'object') {
      errors.push(`${slug}：syncStart 要是对象`)
    }
    else {
      const { ready, maxMs, sliceMs, staticMs, ...rest } = sync as Record<string, unknown>
      if (typeof ready !== 'function')
        errors.push(`${slug}：syncStart.ready 要是函数`)
      for (const [name, value] of [['maxMs', maxMs], ['sliceMs', sliceMs], ['staticMs', staticMs]] as const) {
        if (value !== undefined && !(typeof value === 'number' && Number.isFinite(value) && value > 0))
          errors.push(`${slug}：syncStart.${name} 要是大于 0 的数字`)
      }
      for (const key of Object.keys(rest))
        errors.push(`${slug}：syncStart 里不认识的字段 ${key}（可用：ready、maxMs、sliceMs、staticMs）`)
    }
  }
  return errors
}

export interface StepsSelection { slugs: string[], errors: string[] }

/**
 * 决定 --steps 要跑哪些组件。
 * - 指定了 slug：每个都必须有 steps 文件（否则报错）。
 * - 没指定：所有“有 steps 文件且已移植”的组件。
 */
export function selectStepSlugs(requested: string[], withStepsFile: string[], ported: string[]): StepsSelection {
  if (requested.length) {
    const errors = requested.filter(slug => !withStepsFile.includes(slug)).map(slug => `${slug} 没有 steps 文件（scripts/parity/steps/${slug}.ts）`)
    return { slugs: requested, errors }
  }
  const portedSet = new Set(ported)
  return { slugs: withStepsFile.filter(slug => portedSet.has(slug)).sort(), errors: [] }
}

export interface StepResult {
  slug: string
  scheme: Scheme
  /** 从 0 开始的序号。 */
  index: number
  name: string
  check: 'strict' | 'info'
  capture: 'box' | 'viewport'
  advance: number
  limit: number
  /** 差异像素占内容区的比例；执行或截图失败时是错误信息。 */
  ratio: number | string
}

export type StepVerdict = 'pass' | 'fail' | 'info' | 'error'

export interface StepJudged extends StepResult { verdict: StepVerdict }

/** 步骤自己没写 limit 时用默认阈值。 */
export function stepLimit(step: Pick<Step, 'limit'>): number {
  return step.limit ?? DIFF_RATIO_LIMIT
}

/** 出错的 info 步骤也只是 info；strict 步骤出错算 error（也让运行失败）。 */
export function judgeStep(result: StepResult): StepJudged {
  let verdict: StepVerdict
  if (typeof result.ratio === 'string')
    verdict = result.check === 'info' ? 'info' : 'error'
  else if (result.check === 'info')
    verdict = 'info'
  else
    verdict = result.ratio > result.limit ? 'fail' : 'pass'
  return { ...result, verdict }
}

export function stepsFailed(judged: StepJudged[]): boolean {
  return judged.some(item => item.verdict === 'fail' || item.verdict === 'error')
}

function percent(value: number | string): string {
  return typeof value === 'string' ? '出错' : `${(value * 100).toFixed(2)}%`
}

const VERDICT_TEXT: Record<StepVerdict, string> = { pass: '通过', fail: '不通过', info: '仅记录', error: '出错' }

export function formatStepsReport(judged: StepJudged[]): string {
  const count = (verdict: StepVerdict): number => judged.filter(item => item.verdict === verdict).length
  const lines = [
    '# 交互步骤对比',
    '',
    `默认阈值：差异像素占内容区 ≤ ${(DIFF_RATIO_LIMIT * 100).toFixed(2)}%（步骤可以用 limit 覆盖）。info 步骤只记录不判定。`,
    '真实动效：页面用 reducedMotion: no-preference，rAF 和定时器由假时钟推进；CSS 过渡和 CSS 动画不受假时钟控制，截图时被 Playwright 的 animations: disabled 直接跳到结束状态，所以这里比的是 rAF 驱动的帧和停下来后的状态，不是 CSS 过渡的中间帧。',
    `结果：通过 ${count('pass')}，不通过 ${count('fail')}，出错 ${count('error')}，仅记录 ${count('info')}。`,
  ]
  const slugs = [...new Set(judged.map(item => item.slug))]
  for (const slug of slugs) {
    const items = judged.filter(item => item.slug === slug)
    lines.push('', `## ${slug}`, '', '| # | 步骤 | 检查 | 截图 | 亮色 | 暗色 | 结论 |', '|---|---|---|---|---|---|---|')
    const names = [...new Map(items.map(item => [item.index, item])).values()].sort((a, b) => a.index - b.index)
    for (const first of names) {
      const at = (scheme: Scheme): StepJudged | undefined => items.find(item => item.index === first.index && item.scheme === scheme)
      const light = at('light')
      const dark = at('dark')
      const verdicts = [light, dark].filter((v): v is StepJudged => !!v).map(v => v.verdict)
      const overall = verdicts.includes('fail') ? 'fail' : verdicts.includes('error') ? 'error' : first.check === 'info' ? 'info' : 'pass'
      const limitNote = first.check === 'strict' && first.limit !== DIFF_RATIO_LIMIT ? `（限 ${(first.limit * 100).toFixed(2)}%）` : ''
      lines.push(`| ${first.index + 1} | ${first.name} | ${first.check}${limitNote} | ${first.capture} | ${light ? percent(light.ratio) : '—'} | ${dark ? percent(dark.ratio) : '—'} | ${VERDICT_TEXT[overall]} |`)
    }
  }
  const bad = judged.filter(item => item.verdict === 'fail' || item.verdict === 'error')
  if (bad.length) {
    lines.push('', '## 不通过的原因', '')
    for (const item of bad) {
      const reason = typeof item.ratio === 'string' ? `出错，${item.ratio}` : `差异 ${percent(item.ratio)}，超过 ${(item.limit * 100).toFixed(2)}%`
      lines.push(`- ${item.slug} ${item.scheme} #${item.index + 1} ${item.name}：${reason}`)
    }
  }
  return `${lines.join('\n')}\n`
}
