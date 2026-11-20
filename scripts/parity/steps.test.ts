// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { formatStepsReport, judgeStep, selectStepSlugs, stepImageBase, stepLimit, stepsFailed, stepSlug, validateSteps } from './steps-report'

const base = { slug: 'a', scheme: 'light' as const, index: 0, name: 'open', check: 'strict' as const, capture: 'box' as const, advance: 0, limit: 0.01 }

describe('stepSlug / stepImageBase', () => {
  it('转成文件名片段并带序号', () => {
    expect(stepSlug(' Open: Menu! ')).toBe('open-menu')
    expect(stepImageBase('dark', 2, 'Hover Split')).toBe('dark-03-hover-split')
  })
})

describe('validateSteps', () => {
  it('合法的步骤没有问题', () => {
    expect(validateSteps('a', [{ name: 'rest' }, { name: 'x', run: async () => {}, advance: 10, capture: 'viewport', check: 'info' }, { name: 'y', limit: 0.05 }])).toEqual([])
  })

  it('不是数组或是空数组', () => {
    expect(validateSteps('a', {})).toHaveLength(1)
    expect(validateSteps('a', [])).toEqual(['a：步骤数组是空的'])
  })

  it('逐项报问题：重名、无效字段、info 带 limit', () => {
    const errors = validateSteps('a', [
      { name: 'Open' },
      { name: 'open!' },
      { name: '' },
      { name: 'b', advance: -1 },
      { name: 'c', capture: 'page' },
      { name: 'd', check: 'loose' },
      { name: 'e', limit: 2 },
      { name: 'f', check: 'info', limit: 0.5 },
      { name: 'g', run: 1 },
    ])
    expect(errors).toHaveLength(8)
    expect(errors[0]).toContain('重复')
  })
})

describe('selectStepSlugs', () => {
  it('不指定时取有文件且已移植的', () => {
    expect(selectStepSlugs([], ['b', 'a', 'z'], ['a', 'b', 'c'])).toEqual({ slugs: ['a', 'b'], errors: [] })
  })

  it('指定的 slug 没有 steps 文件就报错', () => {
    const result = selectStepSlugs(['a', 'c'], ['a'], ['a', 'c'])
    expect(result.slugs).toEqual(['a', 'c'])
    expect(result.errors).toEqual(['c 没有 steps 文件（scripts/parity/steps/c.ts）'])
  })
})

describe('judgeStep', () => {
  it('strict 看阈值，info 不判定，出错按检查级别', () => {
    expect(judgeStep({ ...base, ratio: 0.005 }).verdict).toBe('pass')
    expect(judgeStep({ ...base, ratio: 0.02 }).verdict).toBe('fail')
    expect(judgeStep({ ...base, check: 'info', ratio: 0.5 }).verdict).toBe('info')
    expect(judgeStep({ ...base, ratio: '超时' }).verdict).toBe('error')
    expect(judgeStep({ ...base, check: 'info', ratio: '超时' }).verdict).toBe('info')
  })

  it('limit 覆盖默认阈值', () => {
    expect(stepLimit({})).toBe(0.01)
    expect(stepLimit({ limit: 0.05 })).toBe(0.05)
    expect(judgeStep({ ...base, limit: 0.05, ratio: 0.04 }).verdict).toBe('pass')
  })

  it('只要有 fail 或 error 运行就失败', () => {
    expect(stepsFailed([judgeStep({ ...base, ratio: 0 }), judgeStep({ ...base, check: 'info', ratio: 1 })])).toBe(false)
    expect(stepsFailed([judgeStep({ ...base, ratio: 1 })])).toBe(true)
  })
})

describe('formatStepsReport', () => {
  it('每个组件一张表，亮暗并排，并列出不通过的原因', () => {
    const text = formatStepsReport([
      judgeStep({ ...base, ratio: 0.001 }),
      judgeStep({ ...base, scheme: 'dark', ratio: 0.03 }),
      judgeStep({ ...base, index: 1, name: 'mid', check: 'info', ratio: 0.2 }),
    ])
    expect(text).toContain('## a')
    expect(text).toContain('| 1 | open | strict | box | 0.10% | 3.00% | 不通过 |')
    expect(text).toContain('| 2 | mid | info | box | 20.00% | — | 仅记录 |')
    expect(text).toContain('- a dark #1 open：差异 3.00%，超过 1.00%')
    expect(text).toContain('animations: disabled')
  })
})

describe('validateSteps 的字段检查', () => {
  it('拼错或不认识的字段报错，而不是悄悄按 strict 跑', () => {
    const errors = validateSteps('demo', [{ name: 'a', info: true }])
    expect(errors).toEqual([expect.stringContaining('不认识的字段 info')])
    expect(validateSteps('demo', [{ name: 'a', check: 'info', advance: 10 }])).toEqual([])
  })
})
