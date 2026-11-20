// @vitest-environment node
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { describe, expect, it } from 'vitest'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  upstream?: { repository?: string, commit?: string, syncedAt?: string }
}

describe('工作区约定', () => {
  it('测试固定跑在 test 模式', () => {
    expect(process.env.NODE_ENV).toBe('test')
  })

  // 上游同步脚本（FR-8）以这个字段为基准，格式错了会算出错误的 diff。
  it('package.json 锁定了上游提交', () => {
    expect(pkg.upstream?.repository).toBe('https://github.com/kokonut-labs/kokonutui')
    expect(pkg.upstream?.commit).toMatch(/^[0-9a-f]{40}$/)
    expect(pkg.upstream?.syncedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
