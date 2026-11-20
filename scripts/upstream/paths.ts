/**
 * 上游文件和本项目条目之间的对应关系（FR-8）。
 *
 * - components/kokonutui/<slug>.tsx      ↔ 组件条目 <slug>
 * - hooks/<name>.ts                      ↔ composable 条目 <name>（如 use-mobile）
 * - lib/utils.ts                         ↔ 条目 utils
 * - content/docs/<category>/<slug>.mdx   ↔ 组件文案（apps/docs/content/en/...，由 extract-content 生成）
 * - content/docs/<category>/meta.json    ↔ 分类里的组件顺序（apps/docs/content/catalog.json）
 * - content/docs/<category>/index.mdx    ↔ 分类首页，本项目没有对应页面，只提示
 */

/** 本项目关心的上游路径，git diff 只看这些。 */
export const WATCHED_PATHS = ['components/kokonutui', 'hooks', 'lib/utils.ts', 'content/docs']

export type UpstreamFile
  = | { kind: 'component', slug: string }
    | { kind: 'composable', name: string }
    | { kind: 'utils' }
    | { kind: 'docs', category: string, slug: string }
    | { kind: 'order', category: string }
    | { kind: 'other' }

export function classifyUpstreamPath(path: string): UpstreamFile {
  let match = /^components\/kokonutui\/([\w-]+)\.tsx$/.exec(path)
  if (match)
    return { kind: 'component', slug: match[1]! }
  match = /^hooks\/([\w-]+)\.ts$/.exec(path)
  if (match)
    return { kind: 'composable', name: match[1]! }
  if (path === 'lib/utils.ts')
    return { kind: 'utils' }
  match = /^content\/docs\/([\w-]+)\/index\.mdx$/.exec(path)
  if (match)
    return { kind: 'order', category: match[1]! }
  match = /^content\/docs\/([\w-]+)\/([\w-]+)\.mdx$/.exec(path)
  if (match)
    return { kind: 'docs', category: match[1]!, slug: match[2]! }
  match = /^content\/docs\/([\w-]+)\/meta\.json$/.exec(path)
  if (match)
    return { kind: 'order', category: match[1]! }
  return { kind: 'other' }
}

/** registry 条目在上游对应的源文件。 */
export function upstreamPathOf(item: { name: string, type: string }): string {
  if (item.type === 'registry:lib')
    return 'lib/utils.ts'
  if (item.type === 'registry:composable')
    return `hooks/${item.name}.ts`
  return `components/kokonutui/${item.name}.tsx`
}
