/**
 * 上游从锁定提交到 <ref> 改了哪些和本项目有关的文件（FR-8）。
 *
 *   node scripts/upstream/status.ts [ref]          默认 ref 是 origin/HEAD（先运行 upstream:fetch）
 *   node scripts/upstream/status.ts [ref] --json   输出机器可读的结果
 *   node scripts/upstream/status.ts [ref] --from <ref>  从别的提交算起（默认是锁定提交）
 *
 * 看的路径见 paths.ts 的 WATCHED_PATHS；改名按“删除 + 新增”算。
 */
import type { Manifest } from './manifest.ts'
import process from 'node:process'
import { blobAt, existsAt, git, requireCheckout, resolveRef, UPSTREAM_DIR, upstreamLock } from './git.ts'
import { readManifest, readRegistryItems } from './manifest.ts'
import { classifyUpstreamPath, WATCHED_PATHS } from './paths.ts'

export type ChangeKind = 'A' | 'M' | 'D'

export interface Change {
  kind: ChangeKind
  path: string
}

export interface StatusReport {
  from: string
  to: string
  /** git diff 里所有被看的路径，用来和 git diff --stat 对账。 */
  changes: Change[]
  /** needsSync：已移植，而且 manifest 记的上游 blob 和目标提交不一样。 */
  components: Array<Change & { slug: string, ported: boolean, needsSync: boolean, deprecated: boolean }>
  composables: Array<Change & { name: string, ported: boolean, needsSync: boolean }>
  docs: Array<Change & { category: string, slug: string, hasCode: boolean }>
  order: Array<Change & { category: string }>
  other: Change[]
}

export function diffChanges(dir: string, from: string, to: string): Change[] {
  const out = git(dir, ['diff', '--name-status', '--no-renames', from, to, '--', ...WATCHED_PATHS])
  return out.split('\n').filter(Boolean).map((line) => {
    const [kind, path] = line.split('\t') as [string, string]
    return { kind: (kind.startsWith('M') ? 'M' : kind) as ChangeKind, path }
  })
}

/** 一个 slug 在 from 或 to 里有没有组件源码：没有的是 Kokonut UI Pro 的付费预览页，不移植。 */
function hasComponentCode(dir: string, refs: string[], slug: string): boolean {
  return refs.some(ref => existsAt(dir, ref, `components/kokonutui/${slug}.tsx`))
}

export function buildStatus(dir: string, fromRef: string, toRef: string, registryNames: Set<string>, manifest: Manifest): StatusReport {
  const from = resolveRef(dir, fromRef)
  const to = resolveRef(dir, toRef)
  const changes = diffChanges(dir, from, to)
  const report: StatusReport = { from, to, changes, components: [], composables: [], docs: [], order: [], other: [] }
  const stale = (name: string, path: string): boolean =>
    registryNames.has(name) && manifest[name]?.upstreamBlob !== blobAt(dir, to, path)
  for (const change of changes) {
    const file = classifyUpstreamPath(change.path)
    switch (file.kind) {
      case 'component':
        report.components.push({ ...change, slug: file.slug, ported: registryNames.has(file.slug), needsSync: stale(file.slug, change.path), deprecated: manifest[file.slug]?.status === 'deprecated' })
        break
      case 'composable':
        report.composables.push({ ...change, name: file.name, ported: registryNames.has(file.name), needsSync: stale(file.name, change.path) })
        break
      case 'utils':
        report.composables.push({ ...change, name: 'utils', ported: registryNames.has('utils'), needsSync: stale('utils', change.path) })
        break
      case 'docs':
        report.docs.push({ ...change, category: file.category, slug: file.slug, hasCode: hasComponentCode(dir, [from, to], file.slug) })
        break
      case 'order':
        report.order.push({ ...change, category: file.category })
        break
      default:
        report.other.push(change)
    }
  }
  return report
}

const SIGN: Record<ChangeKind, string> = { A: '+', M: '~', D: '-' }

export function formatStatus(report: StatusReport): string {
  const lines = [`上游 ${report.from.slice(0, 7)} → ${report.to.slice(0, 7)}，相关文件变化 ${report.changes.length} 个`]
  const section = (title: string, rows: string[]): void => {
    if (rows.length)
      lines.push('', title, ...rows.map(row => `  ${row}`))
  }
  section('组件', report.components.map((c) => {
    const note = c.kind === 'A'
      ? '新组件，需要移植'
      : c.kind === 'D'
        ? (c.ported ? '上游已删除，下一版标记 deprecated' : '上游已删除，未移植过')
        : (c.ported ? (c.needsSync ? '已移植，需要同步' : '已移植，已和目标一致') : '未移植')
    return `${SIGN[c.kind]} ${c.slug}  ${note}`
  }))
  section('composable 和工具函数', report.composables.map(c => `${SIGN[c.kind]} ${c.path}  ${c.ported ? `已移植为 ${c.name}，${c.needsSync ? '需要同步' : '已和目标一致'}` : '未移植'}`))
  section('文档文案（重新运行 extract-content）', report.docs.map(d => `${SIGN[d.kind]} ${d.category}/${d.slug}${d.hasCode ? '' : '  Pro 预览页，忽略'}`))
  section('分类（meta.json 的顺序、分类首页 index.mdx）', report.order.map(o => `${SIGN[o.kind]} ${o.path}`))
  section('其他', report.other.map(o => `${SIGN[o.kind]} ${o.path}`))
  if (report.changes.length === 0)
    lines.push('没有需要处理的变化')
  return `${lines.join('\n')}\n`
}

function main(): void {
  const args = process.argv.slice(2)
  const fromIndex = args.indexOf('--from')
  const from = fromIndex >= 0 ? args[fromIndex + 1] : upstreamLock().commit
  const ref = args.find((arg, i) => !arg.startsWith('--') && i !== fromIndex + 1) ?? 'origin/HEAD'
  if (!from) {
    console.error('用法：--from <ref>')
    process.exit(1)
  }
  const dir = requireCheckout(UPSTREAM_DIR)
  const names = new Set(readRegistryItems().map(item => item.name))
  const report = buildStatus(dir, from, ref, names, readManifest())
  process.stdout.write(args.includes('--json') ? `${JSON.stringify(report, null, 2)}\n` : formatStatus(report))
}

if (import.meta.filename === process.argv[1])
  main()
