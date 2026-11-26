import { describe, expect, it } from 'vitest'
import { allItems, apiOf, categories, copyOf, findItem, matches, neighbours, pascalName, registryItemOf } from './content'
import { prerenderPaths } from './routes'

describe('组件目录', () => {
  it('9 个分类、116 个组件，编号按分类内顺序', () => {
    expect(categories.map(c => [c.code, c.items.length])).toEqual([
      ['AI', 27],
      ['BG', 10],
      ['CD', 17],
      ['NV', 10],
      ['IN', 16],
      ['MD', 5],
      ['FB', 5],
      ['TX', 10],
      ['BT', 16],
    ])
    expect(allItems).toHaveLength(116)
    expect(findItem('buttons', 'hold-button')?.code).toBe('BT-05')
  })

  it('每个组件都有英文文案', () => {
    for (const item of allItems) {
      const copy = copyOf(item, 'en')
      expect(copy.title, item.slug).not.toBe('')
      expect(copy.description, item.slug).not.toBe('')
    }
  })

  it('缺译时退回英文，组件名不翻译', () => {
    const item = findItem('buttons', 'hold-button')!
    expect(copyOf(item, 'ko')).toEqual(copyOf(item, 'en'))
    expect(copyOf(item, 'zh').title).toBe('Hold Button')
  })

  it('上一个和下一个跨分类连续，首尾为空', () => {
    expect(neighbours(findItem('buttons', 'hold-button')!).prev?.slug).toBe('attract-button')
    expect(neighbours(allItems[0]!).prev).toBeUndefined()
    expect(neighbours(allItems.at(-1)!).next).toBeUndefined()
    const lastAi = categories[0]!.items.at(-1)!
    expect(neighbours(lastAi).next?.category).toBe('backgrounds')
  })

  it('搜索匹配编号、名字和关键词，多个词要全部命中', () => {
    const hold = findItem('buttons', 'hold-button')!
    expect(matches(hold, 'en', 'BT-05')).toBe(true)
    expect(matches(hold, 'en', 'hold button')).toBe(true)
    expect(matches(hold, 'en', 'long press')).toBe(true)
    expect(matches(hold, 'en', 'hold carousel')).toBe(false)
    expect(matches(hold, 'en', '  ')).toBe(true)
  })

  it('slug 转成组件目录名', () => {
    expect(pascalName('hold-button')).toBe('HoldButton')
    expect(pascalName('v0-button')).toBe('V0Button')
  })
})

describe('预渲染路径', () => {
  it('根、404，以及四种语言各自的首页、安装页和 116 个组件页', () => {
    const paths = prerenderPaths()
    expect(paths).toHaveLength(2 + 4 * (2 + 116))
    expect(new Set(paths).size).toBe(paths.length)
    expect(paths).toContain('/zh/docs/buttons/hold-button')
  })
})

describe('属性表数据', () => {
  it('116 个组件都已移植，都有 API 元数据；不在注册表里的没有', () => {
    expect(apiOf(findItem('buttons', 'hold-button')!)?.props.map(p => p.name)).toContain('holdDuration')
    expect(allItems.filter(item => !registryItemOf(item) || !apiOf(item)).map(item => item.slug)).toEqual([])
    expect(apiOf({ ...allItems[0]!, slug: 'not-ported' })).toBeUndefined()
  })
})
