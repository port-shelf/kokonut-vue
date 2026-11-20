// @vitest-environment node
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { generateRegistry } from './generate'

const FIXTURES = fileURLToPath(new URL('./fixtures', import.meta.url))

describe('generateRegistry', () => {
  it('仓库里的条目全部合规，生成结果和已提交的 registry/registry.json 一致', () => {
    const { json, errors } = generateRegistry()
    expect(errors).toEqual([])
    expect(json).toBe(readFileSync(new URL('../../registry/registry.json', import.meta.url), 'utf8'))
  })

  it('从 import 推导 dependencies', () => {
    const { json } = generateRegistry()
    const utils = JSON.parse(json).items.find((item: { name: string }) => item.name === 'utils')
    expect(utils.dependencies).toEqual(['clsx', 'tailwind-merge'])
  })

  it('ui 组件记为官方名字，别的条目的文件记为那个条目的 URL', () => {
    const { json, errors } = generateRegistry([
      {
        name: 'good',
        type: 'registry:component',
        description: 'fixture',
        files: [
          { path: 'components/kokonut-vue/Good/Good.vue', type: 'registry:component' },
          { path: 'components/kokonut-vue/Good/useGood.ts', type: 'registry:component' },
        ],
      },
      {
        name: 'use-helper',
        type: 'registry:composable',
        description: 'fixture',
        files: [{ path: 'composables/useHelper.ts', type: 'registry:composable' }],
      },
    ], FIXTURES)
    expect(errors).toEqual([])
    expect(JSON.parse(json).items[0].registryDependencies).toEqual([
      'button',
      'https://kokonut-vue.github.io/kokonut-vue/r/use-helper.json',
    ])
  })

  it('报告未声明的包、错误的别名、无主的本地文件、不存在的文件和重名条目', () => {
    const { errors } = generateRegistry([
      {
        name: 'bad',
        type: 'registry:component',
        description: 'fixture',
        files: [{ path: 'components/kokonut-vue/Bad/Bad.vue', type: 'registry:component' }],
      },
      {
        name: 'bad',
        type: 'registry:component',
        description: 'duplicate with a missing file',
        files: [{ path: 'components/kokonut-vue/Missing/Missing.vue', type: 'registry:component' }],
      },
    ], FIXTURES)
    expect(errors).toEqual(expect.arrayContaining([
      '条目名重复：bad',
      expect.stringContaining('left-pad'),
      expect.stringContaining('@/lib/utils'),
      expect.stringContaining('./useMissing'),
      expect.stringContaining('文件不存在 components/kokonut-vue/Missing/Missing.vue'),
    ]))
    expect(errors).toHaveLength(5)
  })
})
