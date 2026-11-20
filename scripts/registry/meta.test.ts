import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { items } from '../../registry/items.ts'
import { emitDescriptions, fillModelEventDescriptions, isStale, mainComponentFile, normalizeDefault, normalizePayload, normalizeSlotProps, normalizeType, PROPS_FILE, serializeProps, splitUnion } from './meta.ts'

describe('normalizeType', () => {
  it('去掉可选属性自带的 undefined，双引号改单引号', () => {
    expect(normalizeType('"button" | "submit" | undefined')).toBe('\'button\' | \'submit\'')
    expect(normalizeType('number | undefined')).toBe('number')
  })

  it('别名展开成字面量联合，但已经是联合时不展开', () => {
    expect(normalizeType('HoldButtonVariant | undefined', { expanded: ['"red"', '"green"'] })).toBe('\'red\' | \'green\'')
    expect(normalizeType('"a" | "b"', { expanded: ['"x"', '"y"'] })).toBe('\'a\' | \'b\'')
  })

  it('超过 6 项的联合截断', () => {
    expect(normalizeType('"a" | "b" | "c" | "d" | "e" | "f" | "g" | "h"')).toBe('\'a\' | \'b\' | \'c\' | \'d\' | \'e\' | …')
  })

  it('classValue 显示成 HTMLAttributes 的 class 类型', () => {
    expect(normalizeType('ClassValue')).toBe('HTMLAttributes[\'class\']')
  })

  it('函数类型：只有外层括号时去掉，返回值是联合时保留', () => {
    expect(normalizeType('((value: string, n: number) => unknown) | undefined')).toBe('(value: string, n: number) => unknown')
    expect(normalizeType('((value: string) => void | Promise<void>) | undefined')).toBe('((value: string) => void | Promise<void>)')
  })

  it('splitUnion 不拆括号、泛型里的 |', () => {
    expect(splitUnion('Promise<a | b> | (x | y) | "p | q"')).toEqual(['Promise<a | b>', '(x | y)', '"p | q"'])
  })
})

describe('其他整理', () => {
  it('默认值：undefined 不显示，字符串改单引号', () => {
    expect(normalizeDefault('undefined')).toBeUndefined()
    expect(normalizeDefault(undefined)).toBeUndefined()
    expect(normalizeDefault('"red"')).toBe('\'red\'')
    expect(normalizeDefault('DEFAULT_ITEMS')).toBe('DEFAULT_ITEMS')
  })

  it('事件载荷和插槽参数', () => {
    expect(normalizePayload('[]')).toBeUndefined()
    expect(normalizePayload('[id: string]')).toBe('id: string')
    expect(normalizePayload('[value: boolean | undefined]')).toBe('value: boolean')
    expect(normalizeSlotProps('any')).toBeUndefined()
    expect(normalizeSlotProps('{ item: StackNotification; }')).toBe('{ item: StackNotification }')
  })

  it('从 defineEmits 读事件的 JSDoc', () => {
    const docs = emitDescriptions(`const emit = defineEmits<{
      /** Fires once. */
      done: []
      /** Has
       * two lines. */
      pick: [id: string]
      bare: []
    }>()`)
    expect(docs.get('done')).toBe('Fires once.')
    expect(docs.get('pick')).toBe('Has two lines.')
    expect(docs.get('bare')).toBe('')
  })
})

describe('输出和过期检查', () => {
  const meta = { props: [], events: [], slots: [] }

  it('组件按 slug 排序，输出稳定', () => {
    const json = serializeProps({ zeta: meta, alpha: meta })
    expect(Object.keys(JSON.parse(json))).toEqual(['alpha', 'zeta'])
    expect(serializeProps({ alpha: meta, zeta: meta })).toBe(json)
    expect(json.endsWith('\n')).toBe(true)
  })

  it('isStale：缺文件或内容不同都算过期', () => {
    const json = serializeProps({ alpha: meta })
    expect(isStale(undefined, json)).toBe(true)
    expect(isStale(`${json} `, json)).toBe(true)
    expect(isStale(json, json)).toBe(false)
  })

  it('主组件文件是和目录同名的 .vue', () => {
    expect(mainComponentFile({
      name: 'x',
      type: 'registry:component',
      description: '',
      files: [
        { path: 'components/kokonut-vue/Foo/Bar.vue', type: 'registry:component' },
        { path: 'components/kokonut-vue/Foo/Foo.vue', type: 'registry:component' },
      ],
    })).toBe('components/kokonut-vue/Foo/Foo.vue')
  })
})

describe('props.json', () => {
  const data = JSON.parse(readFileSync(PROPS_FILE, 'utf8')) as Record<string, { props: unknown[] }>
  const components = items.filter(item => item.type === 'registry:component')

  it('每个已移植的组件都有属性元数据，且没有多余的条目', () => {
    expect(components.length).toBeGreaterThan(0)
    for (const component of components) {
      expect(mainComponentFile(component), component.name).toBeDefined()
      expect(data[component.name]?.props.length, component.name).toBeGreaterThan(0)
    }
    expect(Object.keys(data).sort()).toEqual(components.map(component => component.name).sort())
  })
})

describe('fillModelEventDescriptions', () => {
  const props = [{ name: 'open', description: 'Whether it is open.' }, { name: 'empty', description: '' }]

  it('update:<x> 没有自己的说明时沿用同名 prop 的说明', () => {
    const [event] = fillModelEventDescriptions([{ name: 'update:open', description: '' }], props)
    expect(event.description).toBe('Whether it is open.')
  })

  it('已有说明、非 update 事件、找不到 prop 或 prop 无说明时保持原样', () => {
    const events = [
      { name: 'update:open', description: 'Own doc.' },
      { name: 'open', description: '' },
      { name: 'update:missing', description: '' },
      { name: 'update:empty', description: '' },
    ]
    expect(fillModelEventDescriptions(events, props)).toEqual(events)
  })
})
