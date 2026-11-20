/** 上游仓库的检出和 git 调用（FR-8）。上游检出放在 .upstream/kokonutui，不进 git。 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const REPO_ROOT = resolve(import.meta.dirname, '../..')
export const UPSTREAM_DIR = resolve(REPO_ROOT, '.upstream/kokonutui')

interface UpstreamLock {
  repository: string
  commit: string
  syncedAt: string
}

/** package.json 里锁定的上游提交。 */
export function upstreamLock(root: string = REPO_ROOT): UpstreamLock {
  const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as { upstream?: UpstreamLock }
  if (!pkg.upstream?.commit)
    throw new Error('package.json 里没有 upstream.commit')
  return pkg.upstream
}

export function git(dir: string, args: string[]): string {
  return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}

/** 确认检出存在；不存在时提示先运行 upstream:fetch。 */
export function requireCheckout(dir: string = UPSTREAM_DIR): string {
  if (!existsSync(resolve(dir, '.git')))
    throw new Error(`没有上游检出 ${dir}，先运行 pnpm upstream:fetch`)
  return dir
}

/** 某个提交里有没有这个文件。不往终端打印 git 的报错。 */
export function existsAt(dir: string, ref: string, path: string): boolean {
  try {
    execFileSync('git', ['-C', dir, 'cat-file', '-e', `${ref}:${path}`], { stdio: 'ignore' })
    return true
  }
  catch {
    return false
  }
}

/** 某个提交里一个文件的 blob hash；文件不存在时返回 undefined。 */
export function blobAt(dir: string, ref: string, path: string): string | undefined {
  if (!existsAt(dir, ref, path))
    return undefined
  return git(dir, ['rev-parse', `${ref}:${path}`]).trim()
}

export function resolveRef(dir: string, ref: string): string {
  return git(dir, ['rev-parse', '--verify', `${ref}^{commit}`]).trim()
}
