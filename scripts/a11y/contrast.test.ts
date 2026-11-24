// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { contrastOf } from './contrast.ts'

describe('contrastOf', () => {
  it('黑白是 21:1', () => {
    expect(contrastOf(['black', 'white'])).toBeCloseTo(21, 5)
  })

  it('和 a11y 记录里已有的数值一致', () => {
    // stack-panel 说明文字的 before / after（a11y-adjustments.json）
    expect(contrastOf(['zinc-400', 'white'])).toBeCloseTo(2.63, 2)
    expect(contrastOf(['zinc-500', 'white'])).toBeCloseTo(4.83, 2)
    expect(contrastOf(['zinc-500', 'zinc-900'])).toBeCloseTo(3.67, 2)
  })

  it('色相写 none 的颜色（zinc-50）当作无色相', () => {
    expect(contrastOf(['zinc-50', '#fafafa'])).toBeCloseTo(1, 2)
  })

  it('半透明前景按混合后的颜色算', () => {
    expect(contrastOf(['white/100', 'zinc-900'])).toBeGreaterThan(contrastOf(['white/50', 'zinc-900']))
  })

  it('最下面一层必须不透明', () => {
    expect(() => contrastOf(['white', 'black/50'])).toThrow()
  })

  it('认不出的颜色报错', () => {
    expect(() => contrastOf(['zinc-1000', 'white'])).toThrow(/认不出/)
  })
})
