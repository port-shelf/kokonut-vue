/**
 * 从上游 Kokonut UI 的检出目录提取组件目录和英文文案（FR-7）。
 *
 *   node scripts/upstream/extract-content.ts [上游检出目录]
 *
 * 默认读 .upstream/kokonutui（先运行 pnpm upstream:fetch），并要求它停在 package.json 锁定的提交上，
 * 这样提取出的文案和锁定的上游版本一致。
 *
 * 写出：
 * - apps/docs/content/catalog.json：9 个分类的顺序、编号前缀和组件 slug（按上游 meta.json 的顺序）
 * - apps/docs/content/en/<category>/<slug>.json：title、description、keywords、icon
 *
 * 只收有开源代码的组件（components/kokonutui/<slug>.tsx 存在）；Kokonut UI Pro 的付费预览页没有代码，跳过。
 * 组件名不翻译，所以 title 只写在 en 里；其他语言的文件只放 description 和 keywords（T6 / T17）。
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { git, REPO_ROOT, requireCheckout, UPSTREAM_DIR, upstreamLock } from './git.ts'

/** 上游首页给每个分类用的两字母编号，见上游 components/landing/home/parts.ts。 */
export const CATEGORY_CODES: Record<string, string> = {
  ai: 'AI',
  backgrounds: 'BG',
  buttons: 'BT',
  cards: 'CD',
  feedback: 'FB',
  inputs: 'IN',
  media: 'MD',
  navigation: 'NV',
  texts: 'TX',
}

export interface Frontmatter {
  title: string
  description: string
  keywords: string[]
  icon?: string
}

function unquote(value: string): string {
  const trimmed = value.trim()
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith('\'') && trimmed.endsWith('\'')))
    return trimmed.slice(1, -1)
  return trimmed
}

/** YAML 的单行数组：`["a", "b"]` 或 `[a, b]`，上游两种都有。 */
function parseFlowList(value: string): string[] {
  const inner = value.trim().replace(/^\[/, '').replace(/\]$/, '')
  return inner.split(',').map(unquote).filter(Boolean)
}

/** 解析上游 mdx 的 frontmatter。上游只用单行的 key: value 和单行数组，不需要完整的 YAML 解析器。 */
export function parseFrontmatter(mdx: string, file = 'mdx'): Frontmatter {
  const match = /^---\n([\s\S]*?)\n---/.exec(mdx)
  if (!match)
    throw new Error(`${file}: 没有 frontmatter`)
  const fields = new Map<string, string>()
  for (const line of match[1]!.split('\n')) {
    const colon = line.indexOf(':')
    if (colon > 0)
      fields.set(line.slice(0, colon).trim(), line.slice(colon + 1).trim())
  }
  const title = fields.get('title')
  const description = fields.get('description')
  if (!title || !description)
    throw new Error(`${file}: 缺少 title 或 description`)
  const keywords = fields.get('keywords')
  return {
    title: unquote(title),
    description: unquote(description),
    keywords: keywords ? parseFlowList(keywords) : [],
    ...(fields.get('icon') ? { icon: unquote(fields.get('icon')!) } : {}),
  }
}

export interface Catalog {
  categories: Array<{ slug: string, code: string, items: string[] }>
}

function main(): void {
  const upstream = process.argv[2] ?? requireCheckout(UPSTREAM_DIR)
  const head = git(upstream, ['rev-parse', 'HEAD']).trim()
  const { commit } = upstreamLock()
  if (head !== commit) {
    console.error(`上游检出停在 ${head.slice(0, 7)}，不是锁定的 ${commit.slice(0, 7)}；先运行 pnpm upstream:fetch`)
    process.exit(1)
  }
  const root = REPO_ROOT
  const docsDir = resolve(upstream, 'content/docs')
  const rootMeta = JSON.parse(readFileSync(join(docsDir, 'meta.json'), 'utf8')) as { pages: string[] }
  const categories = rootMeta.pages.filter(page => page in CATEGORY_CODES)

  const contentDir = resolve(root, 'apps/docs/content')
  rmSync(join(contentDir, 'en'), { recursive: true, force: true })

  const catalog: Catalog = { categories: [] }
  let count = 0
  for (const category of categories) {
    const meta = JSON.parse(readFileSync(join(docsDir, category, 'meta.json'), 'utf8')) as { pages: string[] }
    const items: string[] = []
    for (const slug of meta.pages) {
      if (!existsSync(resolve(upstream, 'components/kokonutui', `${slug}.tsx`)))
        continue
      const file = join(docsDir, category, `${slug}.mdx`)
      const frontmatter = parseFrontmatter(readFileSync(file, 'utf8'), file)
      const outDir = join(contentDir, 'en', category)
      mkdirSync(outDir, { recursive: true })
      writeFileSync(join(outDir, `${slug}.json`), `${JSON.stringify(frontmatter, null, 2)}\n`)
      items.push(slug)
    }
    catalog.categories.push({ slug: category, code: CATEGORY_CODES[category]!, items })
    count += items.length
  }

  writeFileSync(join(contentDir, 'catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`)
  process.stdout.write(`已提取 ${catalog.categories.length} 个分类、${count} 个组件\n`)
}

if (import.meta.filename === process.argv[1])
  main()
