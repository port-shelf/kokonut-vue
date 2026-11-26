// @vitest-environment node
import type { Buffer } from 'node:buffer'
import { PNG } from 'pngjs'
import { describe, expect, it } from 'vitest'
import { compareImages, sideBySide } from './image'
import { checkExceptions, checkFalsePositives, formatReport, judge } from './report'

/** 白底图，可以在 (x, y) 画一个 w × h 的色块。 */
function image(width: number, height: number, rects: Array<[number, number, number, number, [number, number, number]]> = []): Buffer {
  const png = new PNG({ width, height })
  png.data.fill(255)
  for (const [x, y, w, h, [r, g, b]] of rects) {
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) {
        const k = (j * width + i) * 4
        png.data[k] = r
        png.data[k + 1] = g
        png.data[k + 2] = b
      }
    }
  }
  return PNG.sync.write(png)
}

describe('compareImages', () => {
  it('一样的图差异为 0', () => {
    const a = image(100, 50, [[10, 10, 20, 20, [200, 0, 0]]])
    expect(compareImages(a, a)).toMatchObject({ diffPixels: 0, diffRatio: 0, sizeMismatch: false })
  })

  it('差异按内容区算，不被大片空白稀释', () => {
    // 同一个 10×10 的位置，一张红一张蓝：占整张图 1%，占内容区 100%。
    const a = image(100, 100, [[45, 45, 10, 10, [220, 0, 0]]])
    const b = image(100, 100, [[45, 45, 10, 10, [0, 0, 220]]])
    const result = compareImages(a, b)
    expect(result.diffPixels).toBe(100)
    expect(result.contentBox).toEqual([45, 45, 10, 10])
    expect(result.diffRatio).toBe(1)
  })

  it('内容区取两张图的并集：内容挪了位置会被算进去', () => {
    const a = image(100, 100, [[0, 0, 10, 10, [0, 0, 0]]])
    const b = image(100, 100, [[90, 90, 10, 10, [0, 0, 0]]])
    const result = compareImages(a, b)
    expect(result.contentBox).toEqual([0, 0, 100, 100])
    expect(result.diffPixels).toBe(200)
  })

  it('尺寸不同时补齐并标出来', () => {
    const result = compareImages(image(100, 50), image(80, 50))
    expect(result.sizeMismatch).toBe(true)
    expect(result.width).toBe(100)
    expect(result.diffPixels).toBe(20 * 50)
  })

  it('拼图宽度是几张图加间隔', () => {
    const out = PNG.sync.read(sideBySide([image(10, 5), image(20, 8)], 4))
    expect([out.width, out.height]).toEqual([34, 8])
  })
})

describe('judge', () => {
  const clean = { slug: 'hold-button', schemes: { light: 0.004, dark: 0.008 }, a11y: [] }

  it('都在阈值内就通过', () => {
    expect(judge(clean, {}).verdict).toBe('pass')
  })

  it('超阈值或截图失败就不通过，并写清原因', () => {
    const judged = judge({ ...clean, schemes: { light: 0.02, dark: '超时' } }, {})
    expect(judged.verdict).toBe('fail')
    expect(judged.problems).toEqual(['light：差异 2.00%，超过 1.00%', 'dark：截图失败，超时'])
  })

  it('例外清单里的组件不看像素差异，但 a11y 的严重问题照样不通过', () => {
    const exceptions = { 'hold-button': { reason: '随机粒子', checkedAt: '2026-11-19' } }
    expect(judge({ ...clean, schemes: { light: 0.5 } }, exceptions).verdict).toBe('exception')
    const withA11y = judge({ ...clean, a11y: [{ id: 'color-contrast', impact: 'serious', help: 'contrast', nodes: 2, samples: [] }] }, exceptions)
    expect(withA11y.verdict).toBe('fail')
    expect(withA11y.problems[0]).toContain('a11y serious：color-contrast')
  })

  it('moderate 及以下的 a11y 问题只记录，不算不通过', () => {
    expect(judge({ ...clean, a11y: [{ id: 'region', impact: 'moderate', help: '', nodes: 1, samples: [] }] }, {}).verdict).toBe('pass')
  })
})

describe('checkExceptions', () => {
  const known = new Set(['a', 'b'])
  it('原因、日期、组件名、数量上限都要检查', () => {
    expect(checkExceptions({ a: { reason: 'canvas 噪点', checkedAt: '2026-11-19' } }, known)).toEqual([])
    expect(checkExceptions({ a: { reason: ' ', checkedAt: '11/19' }, x: { reason: 'r', checkedAt: '2026-11-19' } }, known)).toEqual([
      'a 没有写原因',
      'a 的 checkedAt 应为 YYYY-MM-DD',
      '例外清单里的 x 不是已知组件',
    ])
    expect(checkExceptions({ a: { reason: 'r', checkedAt: '2026-11-19' }, b: { reason: 'r', checkedAt: '2026-11-19' } }, known, 1))
      .toEqual(['例外清单有 2 个组件，超过上限 1 个'])
  })
})

describe('checkFalsePositives', () => {
  const known = new Set(['a'])
  it('要有规则或要排除的元素，排除的选择器不能为空', () => {
    expect(checkFalsePositives({ a: { rules: ['color-contrast'], reason: 'r', checkedAt: '2026-11-24' } }, known)).toEqual([])
    expect(checkFalsePositives({ a: { rules: [], exclude: ['span.opacity-55'], reason: 'r', checkedAt: '2026-11-24' } }, known)).toEqual([])
    expect(checkFalsePositives({ a: { rules: [], reason: 'r', checkedAt: '2026-11-24' } }, known)).toEqual(['a11y 误报清单里的 a 没有列出规则或要排除的元素'])
    expect(checkFalsePositives({ a: { rules: [], exclude: [' '], reason: 'r', checkedAt: '2026-11-24' } }, known)).toEqual(['a11y 误报清单里的 a 的 exclude 要是非空的选择器'])
  })
})

describe('formatReport', () => {
  it('列出每个组件的结果和不通过的原因', () => {
    const text = formatReport([
      judge({ slug: 'a', schemes: { light: 0.001 }, a11y: [] }, {}),
      judge({ slug: 'b', schemes: { light: 0.3 }, a11y: [] }, {}),
    ])
    expect(text).toContain('结果：通过 1，例外 0，不通过 1。')
    expect(text).toContain('| a | 0.10% | — | 无 | 通过 |')
    expect(text).toContain('- b\n  - light：差异 30.00%，超过 1.00%')
  })
})
