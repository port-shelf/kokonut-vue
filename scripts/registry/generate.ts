/**
 * 根据 registry/items.ts 和源码里的 import 生成 registry/registry.json（FR-5）。
 *
 *   node scripts/registry/generate.ts          写入 registry/registry.json
 *   node scripts/registry/generate.ts --check  只校验：import 合规，并且 registry.json 是最新的
 */
import type { RegistryItemSource } from '../../registry/items.ts'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import { registrySchema } from 'shadcn-vue/schema'
import { registryItemUrl, SITE_URL } from '../../apps/docs/site.config.ts'
import { items } from '../../registry/items.ts'
import { classifyImport, extractImports } from './imports.ts'

const REPO_ROOT = resolve(import.meta.dirname, '../..')
export const REGISTRY_ROOT = resolve(REPO_ROOT, 'registry')
const REGISTRY_FILE = resolve(REGISTRY_ROOT, 'registry.json')

/** 允许出现在组件里的 npm 包：根 package.json 里用 `catalog:runtime` 声明的依赖，版本由 catalog 统一管理。 */
function allowedPackages(): Set<string> {
  const pkg = JSON.parse(readFileSync(resolve(REPO_ROOT, 'package.json'), 'utf8')) as { devDependencies?: Record<string, string> }
  return new Set(Object.entries(pkg.devDependencies ?? {})
    .filter(([, version]) => version === 'catalog:runtime')
    .map(([name]) => name))
}

function stripExtension(path: string): string {
  return path.replace(/\.(?:ts|vue)$/, '')
}

function matchesFile(files: Set<string>, importPath: string): boolean {
  return files.has(importPath) || files.has(`${importPath}/index`)
}

interface Context {
  root: string
  allowed: Set<string>
  /** 不带扩展名的文件路径 → 所属条目名。 */
  owners: Map<string, string>
}

function buildItem(source: RegistryItemSource, context: Context): { item: Record<string, unknown>, errors: string[] } {
  const errors: string[] = []
  const dependencies = new Set<string>()
  const registryDependencies = new Set<string>()
  const ownFiles = new Set(source.files.map(file => stripExtension(file.path)))

  for (const file of source.files) {
    const absolute = resolve(context.root, file.path)
    if (!existsSync(absolute)) {
      errors.push(`${source.name}: 文件不存在 ${file.path}`)
      continue
    }
    for (const specifier of extractImports(readFileSync(absolute, 'utf8'), file.path)) {
      const result = classifyImport(specifier, file.path)
      switch (result.kind) {
        case 'provided':
        case 'utils':
          break
        case 'package':
          if (context.allowed.has(result.name))
            dependencies.add(result.name)
          else
            errors.push(`${file.path}: 引用了 ${result.name}，但它没有在根 package.json 里以 catalog:runtime 声明`)
          break
        case 'ui':
          registryDependencies.add(result.name)
          break
        case 'local': {
          // import 可以带扩展名（./HoldButton.vue），也可以不带（./useHold）。
          result.path = stripExtension(result.path)
          if (matchesFile(ownFiles, result.path))
            break
          // 属于别的条目的文件（composable、别的组件）：让那个条目单独安装，文件才会落到用户对应的别名目录里。
          const owner = context.owners.get(result.path) ?? context.owners.get(`${result.path}/index`)
          if (owner)
            registryDependencies.add(registryItemUrl(owner))
          else
            errors.push(`${file.path}: 引用了 ${specifier}，但没有任何条目包含这个文件`)
          break
        }
        case 'invalid':
          errors.push(`${file.path}: ${specifier}：${result.reason}`)
          break
      }
    }
  }

  const item: Record<string, unknown> = {
    name: source.name,
    type: source.type,
    ...(source.title ? { title: source.title } : {}),
    description: source.description,
    ...(dependencies.size > 0 ? { dependencies: [...dependencies].sort() } : {}),
    ...(registryDependencies.size > 0 ? { registryDependencies: [...registryDependencies].sort() } : {}),
    files: source.files.map(file => ({ path: file.path, type: file.type, ...(file.target ? { target: file.target } : {}) })),
  }
  return { item, errors }
}

/** 生成 registry.json 的内容；有错误时一并返回。`root` 是条目文件路径的基准目录。 */
export function generateRegistry(sources: RegistryItemSource[] = items, root: string = REGISTRY_ROOT): { json: string, errors: string[] } {
  const errors: string[] = []
  const owners = new Map<string, string>()
  const seen = new Set<string>()
  for (const source of sources) {
    if (seen.has(source.name))
      errors.push(`条目名重复：${source.name}`)
    seen.add(source.name)
    for (const file of source.files) {
      const key = stripExtension(file.path)
      const previous = owners.get(key)
      if (previous && previous !== source.name)
        errors.push(`${file.path} 同时属于 ${previous} 和 ${source.name}`)
      owners.set(key, source.name)
    }
  }

  const context: Context = { root, allowed: allowedPackages(), owners }
  const built = sources.map(source => buildItem(source, context))
  errors.push(...built.flatMap(result => result.errors))

  const registry = {
    $schema: 'https://shadcn-vue.com/schema/registry.json',
    name: 'kokonut-vue',
    homepage: SITE_URL,
    items: built.map(result => result.item),
  }
  const parsed = registrySchema.safeParse(registry)
  if (!parsed.success)
    errors.push(`registry.json 不符合 shadcn-vue 的 schema：${parsed.error.message}`)

  return { json: `${JSON.stringify(registry, null, 2)}\n`, errors }
}

function main(): void {
  const check = process.argv.includes('--check')
  const { json, errors } = generateRegistry()
  if (errors.length > 0) {
    console.error(`registry 校验失败：\n${errors.map(error => `  - ${error}`).join('\n')}`)
    process.exit(1)
  }

  if (check) {
    const current = existsSync(REGISTRY_FILE) ? readFileSync(REGISTRY_FILE, 'utf8') : ''
    if (current !== json) {
      console.error('registry/registry.json 不是最新的，请运行 pnpm registry:generate')
      process.exit(1)
    }
    process.stdout.write(`registry/registry.json 是最新的，共 ${items.length} 个条目\n`)
    return
  }

  writeFileSync(REGISTRY_FILE, json)
  process.stdout.write(`已写入 registry/registry.json，共 ${items.length} 个条目\n`)
}

if (import.meta.filename === process.argv[1])
  main()
