/**
 * 看一个条目在上游从锁定提交到 <ref> 的改动，移植同步时对照用（FR-8）。
 *
 *   node scripts/upstream/diff.ts <名字> [ref]
 *
 * <名字> 是组件 slug（hold-button）、composable 名（use-mobile）或 utils。
 * 组件会一起显示源码和文档页（mdx）的改动。默认 ref 是 origin/HEAD。
 */
import { execFileSync } from 'node:child_process'
import process from 'node:process'
import { git, requireCheckout, resolveRef, UPSTREAM_DIR, upstreamLock } from './git.ts'

/** 一个名字在上游可能对应的文件。 */
export function upstreamPathsFor(dir: string, ref: string, name: string): string[] {
  if (name === 'utils')
    return ['lib/utils.ts']
  if (name.startsWith('use-'))
    return [`hooks/${name}.ts`]
  // 文档页可能换过分类，所以按文件名在两个提交里都找一遍。
  const docs = git(dir, ['ls-tree', '-r', '--name-only', ref, '--', 'content/docs'])
    .split('\n')
    .filter(path => path.endsWith(`/${name}.mdx`))
  return [`components/kokonutui/${name}.tsx`, ...docs]
}

function main(): void {
  const [name, ref = 'origin/HEAD'] = process.argv.slice(2).filter(arg => !arg.startsWith('--'))
  if (!name) {
    console.error('用法：node scripts/upstream/diff.ts <名字> [ref]')
    process.exit(1)
  }
  const dir = requireCheckout(UPSTREAM_DIR)
  const from = upstreamLock().commit
  const to = resolveRef(dir, ref)
  const paths = [...new Set([...upstreamPathsFor(dir, from, name), ...upstreamPathsFor(dir, to, name)])]
  // 交给 git 自己输出，保留颜色和分页。
  execFileSync('git', ['-C', dir, 'diff', '--no-renames', from, to, '--', ...paths], { stdio: 'inherit' })
}

if (import.meta.filename === process.argv[1])
  main()
