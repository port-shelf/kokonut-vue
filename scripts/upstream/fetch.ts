/**
 * 准备上游检出（FR-8）：没有就克隆，有就拉取最新，然后切到 package.json 里锁定的提交。
 *
 *   node scripts/upstream/fetch.ts
 *
 * 用 --filter=blob:none 克隆：有全部提交历史，文件内容按需下载。
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import process from 'node:process'
import { git, UPSTREAM_DIR, upstreamLock } from './git.ts'

function main(): void {
  const lock = upstreamLock()
  if (existsSync(resolve(UPSTREAM_DIR, '.git'))) {
    git(UPSTREAM_DIR, ['fetch', '--quiet', 'origin'])
  }
  else {
    mkdirSync(dirname(UPSTREAM_DIR), { recursive: true })
    execFileSync('git', ['clone', '--quiet', '--filter=blob:none', '--no-checkout', lock.repository, UPSTREAM_DIR], { stdio: 'inherit' })
  }
  git(UPSTREAM_DIR, ['checkout', '--quiet', '--detach', lock.commit])
  const latest = git(UPSTREAM_DIR, ['rev-parse', '--short', 'origin/HEAD']).trim()
  process.stdout.write(`上游检出在 ${UPSTREAM_DIR}，已切到锁定提交 ${lock.commit.slice(0, 7)}；origin/HEAD 是 ${latest}\n`)
}

main()
