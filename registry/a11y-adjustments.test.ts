// @vitest-environment node
// 上游本身有真实的无障碍问题时，我们按 WCAG AA 做最小调整并记在 a11y-adjustments.json（用户 2026-11-19 确认的做法）。
// 两类：配色对比度（kind 省略或 "contrast"），以及可访问名称等 ARIA 问题（kind: "aria"，写明 axe 规则和原因）。
// 这里保证记录和代码一致：记录的条目、文件存在，改后的写法确实在源码里；对比度类的改后对比度要达标。
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import adjustments from './a11y-adjustments.json'
import registry from './registry.json'

interface Adjustment {
  kind?: 'contrast' | 'aria'
  where: string
  file: string
  upstream: string
  ours: string
  /** kind 为 contrast 时必填。 */
  contrast?: Record<'light' | 'dark', { background: string, before: number, after: number }>
  /** WCAG 的大字（24px 以上，或 18.66px 以上且 font-weight ≥ 700）：AA 只要 3:1。用了要在 reason 里写字号。 */
  largeText?: boolean
  /** 文字之外的图形对象（图标、控件边界，WCAG 1.4.11）：AA 只要 3:1。用了要在 reason 里写是什么图形。 */
  nonText?: boolean
  /** kind 为 aria 时必填：axe 规则 id 和原因。 */
  rule?: string
  reason?: string
  checkedAt: string
}

const entries = Object.entries(adjustments as Record<string, Adjustment[]>)
  .flatMap(([slug, list]) => list.map(item => [`${slug}：${item.where}`, slug, item] as const))

describe('a11y 调整记录', () => {
  it.each(entries)('%s', (_, slug, item) => {
    const entry = registry.items.find(i => i.name === slug)
    expect(entry, `${slug} 不是 registry 条目`).toBeDefined()
    // 文件要是这个条目自己的文件；组件没有默认内容、文字只在文档站演示里时（例：flow-field），也可以是这个组件的演示。
    expect([...entry!.files.map(f => f.path), `../apps/docs/src/demos/${slug}.vue`]).toContain(item.file)
    const url = new URL(item.file, import.meta.url)
    expect(existsSync(url)).toBe(true)
    expect(readFileSync(url, 'utf8')).toContain(item.ours)
    expect(item.upstream).not.toBe(item.ours)
    expect(item.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    if (item.kind === 'aria') {
      expect(item.rule, 'aria 类要写 axe 规则 id').toMatch(/^[a-z-]+$/)
      expect(item.reason?.trim(), 'aria 类要写原因').toBeTruthy()
      return
    }
    expect(item.largeText && item.nonText, 'largeText 和 nonText 只能二选一').toBeFalsy()
    const minimum = item.largeText || item.nonText ? 3 : 4.5
    if (item.largeText)
      expect(item.reason?.trim(), '大字要在 reason 里写字号').toBeTruthy()
    if (item.nonText)
      expect(item.reason?.trim(), '图形对象要在 reason 里写是什么').toBeTruthy()
    for (const scheme of ['light', 'dark'] as const)
      expect(item.contrast?.[scheme].after, `${scheme} 调整后仍低于 ${minimum}:1`).toBeGreaterThanOrEqual(minimum)
  })
})
