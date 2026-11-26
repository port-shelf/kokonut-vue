/** 一致性对比的判定和报告（FR-9）。不碰浏览器，方便单测。 */

/** 差异像素占内容区的比例超过它就算不一致。初始值 1%，T9 试点时按真实组件校准。 */
export const DIFF_RATIO_LIMIT = 0.01

export type Scheme = 'light' | 'dark'

export interface ParityException {
  reason: string
  /** 人工核对的日期，YYYY-MM-DD。 */
  checkedAt: string
}
export type ParityExceptions = Record<string, ParityException>

/**
 * 核实过的 a11y 误报：axe 算错了、实际没有问题的规则。只跳过这里列出的组件和规则，其他问题照常算。
 * 例：axe 不识别 clip-path，会把被完全裁掉的填充层当成文字背景。
 */
export interface A11yFalsePositive {
  /** 整个组件跳过的规则；只想跳过个别元素时留空，改写 exclude。 */
  rules: string[]
  /**
   * 不参与扫描的元素（演示区里的 CSS 选择器），其他元素的所有规则照常扫。
   * 比跳过整条规则窄，用于用户决定保留上游的临时状态（例：ai-code-run 播放中变淡的代码行）。
   */
  exclude?: string[]
  reason: string
  checkedAt: string
}
export type A11yFalsePositives = Record<string, A11yFalsePositive>

export interface A11yViolation {
  id: string
  impact: string
  help: string
  nodes: number
  /** 前几个出问题的元素选择器，方便定位。 */
  samples: string[]
}

export interface ComponentResult {
  slug: string
  /** 每种配色的差异像素占比；截图失败时是错误信息。 */
  schemes: Partial<Record<Scheme, number | string>>
  a11y: A11yViolation[]
}

export type Verdict = 'pass' | 'fail' | 'exception'

export interface Judged extends ComponentResult {
  verdict: Verdict
  problems: string[]
  /** 按误报清单跳过的 a11y 规则。 */
  ignored: string[]
}

/** serious 和 critical 级别的 a11y 问题必须修，例外清单也不能豁免。 */
export const BLOCKING_IMPACTS = new Set(['serious', 'critical'])

export function judge(result: ComponentResult, exceptions: ParityExceptions, limit = DIFF_RATIO_LIMIT, falsePositives: A11yFalsePositives = {}): Judged {
  const problems: string[] = []
  const ignoredRules = new Set(falsePositives[result.slug]?.rules ?? [])
  const ignored: string[] = []
  const excepted = result.slug in exceptions
  if (!excepted) {
    for (const [scheme, value] of Object.entries(result.schemes)) {
      if (typeof value === 'string')
        problems.push(`${scheme}：截图失败，${value}`)
      else if (value > limit)
        problems.push(`${scheme}：差异 ${(value * 100).toFixed(2)}%，超过 ${(limit * 100).toFixed(2)}%`)
    }
  }
  for (const violation of result.a11y) {
    if (ignoredRules.has(violation.id)) {
      ignored.push(violation.id)
      continue
    }
    if (BLOCKING_IMPACTS.has(violation.impact))
      problems.push(`a11y ${violation.impact}：${violation.id}（${violation.nodes} 处）${violation.help}`)
  }
  const verdict: Verdict = problems.length > 0 ? 'fail' : excepted ? 'exception' : 'pass'
  return { ...result, verdict, problems, ignored }
}

/** 例外清单的格式检查：原因不能空，日期要是 YYYY-MM-DD，且不超过 15 个（FR-9 验收）。 */
export function checkExceptions(exceptions: ParityExceptions, knownSlugs: Set<string>, max = 15): string[] {
  const errors: string[] = []
  const entries = Object.entries(exceptions)
  if (entries.length > max)
    errors.push(`例外清单有 ${entries.length} 个组件，超过上限 ${max} 个`)
  for (const [slug, entry] of entries) {
    if (!knownSlugs.has(slug))
      errors.push(`例外清单里的 ${slug} 不是已知组件`)
    if (!entry.reason?.trim())
      errors.push(`${slug} 没有写原因`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.checkedAt ?? ''))
      errors.push(`${slug} 的 checkedAt 应为 YYYY-MM-DD`)
  }
  return errors
}

/** 误报清单的格式检查：要写规则、原因和核对日期。 */
export function checkFalsePositives(entries: A11yFalsePositives, knownSlugs: Set<string>): string[] {
  const errors: string[] = []
  for (const [slug, entry] of Object.entries(entries)) {
    if (!knownSlugs.has(slug))
      errors.push(`a11y 误报清单里的 ${slug} 不是已知组件`)
    if (!entry.rules?.length && !entry.exclude?.length)
      errors.push(`a11y 误报清单里的 ${slug} 没有列出规则或要排除的元素`)
    if (entry.exclude?.some(selector => typeof selector !== 'string' || !selector.trim()))
      errors.push(`a11y 误报清单里的 ${slug} 的 exclude 要是非空的选择器`)
    if (!entry.reason?.trim())
      errors.push(`a11y 误报清单里的 ${slug} 没有写原因`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.checkedAt ?? ''))
      errors.push(`a11y 误报清单里的 ${slug} 的 checkedAt 应为 YYYY-MM-DD`)
  }
  return errors
}

function percent(value: number | string | undefined): string {
  if (value === undefined)
    return '—'
  return typeof value === 'string' ? '出错' : `${(value * 100).toFixed(2)}%`
}

function a11yCell(item: Judged): string {
  const shown = item.a11y.filter(v => !item.ignored.includes(v.id)).map(v => `${v.impact}:${v.id}`)
  const ignored = item.ignored.map(id => `${id}（已核实误报）`)
  return [...shown, ...ignored].join(' ') || '无'
}

export function formatReport(judged: Judged[], limit = DIFF_RATIO_LIMIT): string {
  const count = (verdict: Verdict): number => judged.filter(item => item.verdict === verdict).length
  const lines = [
    `# 一致性对比`,
    '',
    `阈值：差异像素占内容区 ≤ ${(limit * 100).toFixed(2)}%，a11y 不能有 serious 或 critical。`,
    `结果：通过 ${count('pass')}，例外 ${count('exception')}，不通过 ${count('fail')}。`,
    '',
    '| 组件 | 亮色 | 暗色 | a11y | 结论 |',
    '|---|---|---|---|---|',
    ...judged.map(item => `| ${item.slug} | ${percent(item.schemes.light)} | ${percent(item.schemes.dark)} | ${a11yCell(item)} | ${{ pass: '通过', fail: '不通过', exception: '例外' }[item.verdict]} |`),
  ]
  const failed = judged.filter(item => item.verdict === 'fail')
  if (failed.length) {
    lines.push('', '## 不通过的原因', '')
    for (const item of failed)
      lines.push(`- ${item.slug}`, ...item.problems.map(problem => `  - ${problem}`))
  }
  return `${lines.join('\n')}\n`
}
