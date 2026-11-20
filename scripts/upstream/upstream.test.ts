// @vitest-environment node
import type { Manifest } from './manifest'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { blobAt } from './git'
import { checkManifest } from './manifest'
import { classifyUpstreamPath, upstreamPathOf, WATCHED_PATHS } from './paths'
import { buildStatus, formatStatus } from './status'

/** 一个模拟上游的 git 仓库：v1 和 v2 两个提交。 */
let repo: string

function sh(args: string[]): string {
  return execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' })
}
function put(path: string, content: string): void {
  mkdirSync(dirname(join(repo, path)), { recursive: true })
  writeFileSync(join(repo, path), content)
}

beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), 'kv-upstream-'))
  sh(['init', '--quiet', '-b', 'main'])
  sh(['config', 'user.email', 'test@example.com'])
  sh(['config', 'user.name', 'test'])
  put('components/kokonutui/hold-button.tsx', 'v1')
  put('components/kokonutui/old-card.tsx', 'v1')
  put('components/kokonutui/same-button.tsx', 'v1')
  put('hooks/use-mobile.ts', 'v1')
  put('lib/utils.ts', 'v1')
  put('content/docs/buttons/meta.json', '{}')
  put('content/docs/buttons/hold-button.mdx', 'v1')
  put('content/docs/buttons/pay-button.mdx', 'pro v1')
  put('README.md', 'v1')
  sh(['add', '-A'])
  sh(['commit', '--quiet', '-m', 'v1'])
  sh(['tag', 'v1'])

  put('components/kokonutui/hold-button.tsx', 'v2')
  put('components/kokonutui/new-button.tsx', 'v2')
  rmSync(join(repo, 'components/kokonutui/old-card.tsx'))
  put('hooks/use-mobile.ts', 'v2')
  put('content/docs/buttons/meta.json', '{"pages":[]}')
  put('content/docs/buttons/index.mdx', 'v2')
  put('content/docs/buttons/hold-button.mdx', 'v2')
  put('content/docs/buttons/pay-button.mdx', 'pro v2')
  put('README.md', 'v2')
  sh(['add', '-A'])
  sh(['commit', '--quiet', '-m', 'v2'])
  sh(['tag', 'v2'])
}, 60_000)

afterAll(() => rmSync(repo, { recursive: true, force: true }))

describe('classifyUpstreamPath', () => {
  it('按路径分成组件、composable、工具函数、文案、分类和其他', () => {
    expect(classifyUpstreamPath('components/kokonutui/hold-button.tsx')).toEqual({ kind: 'component', slug: 'hold-button' })
    expect(classifyUpstreamPath('hooks/use-mobile.ts')).toEqual({ kind: 'composable', name: 'use-mobile' })
    expect(classifyUpstreamPath('lib/utils.ts')).toEqual({ kind: 'utils' })
    expect(classifyUpstreamPath('content/docs/buttons/hold-button.mdx')).toEqual({ kind: 'docs', category: 'buttons', slug: 'hold-button' })
    expect(classifyUpstreamPath('content/docs/buttons/meta.json')).toEqual({ kind: 'order', category: 'buttons' })
    expect(classifyUpstreamPath('content/docs/buttons/index.mdx')).toEqual({ kind: 'order', category: 'buttons' })
    expect(classifyUpstreamPath('content/docs/index.mdx')).toEqual({ kind: 'other' })
  })

  it('registry 条目对应的上游文件', () => {
    expect(upstreamPathOf({ name: 'utils', type: 'registry:lib' })).toBe('lib/utils.ts')
    expect(upstreamPathOf({ name: 'use-mobile', type: 'registry:composable' })).toBe('hooks/use-mobile.ts')
    expect(upstreamPathOf({ name: 'hold-button', type: 'registry:component' })).toBe('components/kokonutui/hold-button.tsx')
  })
})

describe('buildStatus', () => {
  function report(manifest: Manifest = {}, names = ['hold-button', 'same-button', 'use-mobile', 'utils', 'old-card']) {
    return buildStatus(repo, 'v1', 'v2', new Set(names), manifest)
  }

  it('和 git diff --stat 在关注路径上的文件完全一致（FR-8 验收）', () => {
    const stat = sh(['diff', '--stat', '--name-only', '--no-renames', 'v1', 'v2', '--', ...WATCHED_PATHS]).split('\n').filter(Boolean).sort()
    expect(report().changes.map(change => change.path).sort()).toEqual(stat)
    expect(stat).not.toContain('README.md')
  })

  it('按类型归组，标出新增、修改、删除和 Pro 预览页', () => {
    const r = report()
    expect(r.components.map(c => [c.kind, c.slug, c.ported])).toEqual([
      ['M', 'hold-button', true],
      ['A', 'new-button', false],
      ['D', 'old-card', true],
    ])
    expect(r.composables.map(c => [c.kind, c.name])).toEqual([['M', 'use-mobile']])
    expect(r.docs.map(d => [d.slug, d.hasCode])).toEqual([['hold-button', true], ['pay-button', false]])
    expect(r.order.map(o => o.path)).toEqual(['content/docs/buttons/index.mdx', 'content/docs/buttons/meta.json'])
  })

  it('需要同步：已移植且 manifest 的 blob 和目标提交不同', () => {
    const atV2 = blobAt(repo, 'v2', 'hooks/use-mobile.ts')!
    const atV1 = blobAt(repo, 'v1', 'components/kokonutui/hold-button.tsx')!
    const r = report({
      'use-mobile': { upstreamPath: 'hooks/use-mobile.ts', upstreamBlob: atV2, status: 'ported' },
      'hold-button': { upstreamPath: 'components/kokonutui/hold-button.tsx', upstreamBlob: atV1, status: 'ported' },
    })
    expect(r.composables[0]!.needsSync).toBe(false)
    expect(r.components.find(c => c.slug === 'hold-button')!.needsSync).toBe(true)
    expect(r.components.find(c => c.slug === 'new-button')!.needsSync).toBe(false)
    const text = formatStatus(r)
    expect(text).toContain('~ hold-button  已移植，需要同步')
    expect(text).toContain('+ new-button  新组件，需要移植')
    expect(text).toContain('- old-card  上游已删除，下一版标记 deprecated')
    expect(text).toContain('已移植为 use-mobile，已和目标一致')
    expect(text).toContain('pay-button  Pro 预览页，忽略')
  })

  it('没有变化时明确说出来', () => {
    expect(formatStatus(buildStatus(repo, 'v2', 'v2', new Set(), {}))).toContain('没有需要处理的变化')
  })
})

describe('checkManifest', () => {
  const blob = 'a'.repeat(40)
  const items = [{ name: 'utils', type: 'registry:lib' }, { name: 'use-mobile', type: 'registry:composable' }]

  it('条目和 manifest 一一对应时通过', () => {
    expect(checkManifest(items, {
      'utils': { upstreamPath: 'lib/utils.ts', upstreamBlob: blob, status: 'ported' },
      'use-mobile': { upstreamPath: 'hooks/use-mobile.ts', upstreamBlob: blob, status: 'ported' },
    })).toEqual([])
  })

  it('缺条目、多条目、路径不对、hash 格式不对都报错', () => {
    const errors = checkManifest(items, {
      utils: { upstreamPath: 'lib/cn.ts', upstreamBlob: blob, status: 'ported' },
      gone: { upstreamPath: 'components/kokonutui/gone.tsx', upstreamBlob: blob, status: 'deprecated' },
    })
    expect(errors).toEqual([
      expect.stringContaining('utils 的 upstreamPath 应为 lib/utils.ts'),
      expect.stringContaining('use-mobile 不在 registry/manifest.json 里'),
      expect.stringContaining('gone 已经没有对应的 registry 条目'),
    ])
    expect(checkManifest([items[0]!], { utils: { upstreamPath: 'lib/utils.ts', upstreamBlob: 'abc', status: 'ported' } }))
      .toEqual([expect.stringContaining('不是 40 位 hash')])
  })
})
