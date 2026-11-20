// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { checkI18n } from './check'

let dir: string

function write(path: string, data: unknown): void {
  const file = join(dir, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(data))
}

/** 一个最小的合规站点：一个分类、一个组件，四种语言齐全。 */
function setupValid(): void {
  dir = mkdtempSync(join(tmpdir(), 'kv-i18n-'))
  const en = { 'home.browse': 'Browse {count} components', 'copy': 'Copy' }
  write('i18n/en.json', en)
  write('i18n/zh.json', { 'home.browse': '浏览 {count} 个组件', 'copy': '复制' })
  write('i18n/ja.json', { 'home.browse': '{count} 個のコンポーネント', 'copy': 'コピー' })
  write('i18n/ko.json', { 'home.browse': '컴포넌트 {count}개', 'copy': '복사' })
  write('content/catalog.json', { categories: [{ slug: 'buttons', items: ['hold-button'] }] })
  write('content/en/buttons/hold-button.json', { title: 'Hold Button', description: 'Press and hold.', keywords: ['press'], icon: 'Fingerprint' })
  for (const locale of ['zh', 'ja', 'ko'])
    write(`content/${locale}/buttons/hold-button.json`, { description: `${locale} description`, keywords: ['x'] })
}

afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('checkI18n', () => {
  it('齐全的站点没有问题', () => {
    setupValid()
    expect(checkI18n(dir)).toEqual({ errors: [], missingContent: [] })
  })

  it('界面文案缺键、多键、空值、占位符不一致都报错', () => {
    setupValid()
    write('i18n/zh.json', { 'home.browse': '浏览全部组件', 'extra': '多余' })
    write('i18n/ja.json', { 'home.browse': '{count} 個', 'copy': ' ' })
    const { errors } = checkI18n(dir)
    expect(errors).toEqual(expect.arrayContaining([
      expect.stringContaining('zh.json 缺少 copy'),
      expect.stringContaining('zh.json 多了 en 里没有的 extra'),
      expect.stringContaining('zh.json 的 home.browse 占位符'),
      expect.stringContaining('ja.json 的 copy 是空的'),
    ]))
    expect(errors).toHaveLength(4)
  })

  it('其他语言不能翻译组件名，不能有多余字段或多余组件', () => {
    setupValid()
    write('content/zh/buttons/hold-button.json', { title: '长按按钮', description: '按住确认', keywords: ['x'], icon: 'X' })
    write('content/ko/buttons/ghost.json', { description: 'x', keywords: ['x'] })
    const { errors } = checkI18n(dir)
    expect(errors).toEqual(expect.arrayContaining([
      expect.stringContaining('content/zh/buttons/hold-button.json 不应有 title（组件名不翻译'),
      expect.stringContaining('content/zh/buttons/hold-button.json 不应有 icon'),
      expect.stringContaining('content/ko/buttons/ghost.json 不在 catalog.json 里'),
    ]))
    expect(errors).toHaveLength(3)
  })

  it('英文缺失是错误，其他语言缺失单独列出', () => {
    setupValid()
    rmSync(join(dir, 'content/en/buttons/hold-button.json'))
    rmSync(join(dir, 'content/ja/buttons/hold-button.json'))
    write('content/ko/buttons/hold-button.json', { description: '', keywords: [] })
    const result = checkI18n(dir)
    expect(result.errors).toEqual(expect.arrayContaining([
      expect.stringContaining('content/en/buttons/hold-button.json 缺失'),
      expect.stringContaining('content/ko/buttons/hold-button.json 的 description 缺失或为空'),
      expect.stringContaining('content/ko/buttons/hold-button.json 的 keywords 缺失或为空'),
    ]))
    expect(result.missingContent).toEqual(['content/ja/buttons/hold-button.json'])
  })

  it('仓库里的界面文案已经齐全', () => {
    const docs = fileURLToPath(new URL('../../apps/docs', import.meta.url))
    expect(checkI18n(docs).errors).toEqual([])
  })
})
