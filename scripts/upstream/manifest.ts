/**
 * registry/manifest.json：每个已移植条目对应的上游文件和它当时的 blob hash（FR-8）。
 * 上游这个文件的 blob 变了，就说明我们的移植落后了。
 *
 *   node scripts/upstream/manifest.ts --check            不联网：manifest 和 registry 条目一一对应（pnpm check 里跑）
 *   node scripts/upstream/manifest.ts --sync             给新移植、还没记录的条目补上锁定提交里的 blob
 *   node scripts/upstream/manifest.ts --refresh <name>   同步完某个条目后，把它的 blob 更新到锁定提交
 *   node scripts/upstream/manifest.ts --verify           对照锁定提交，列出 blob 对不上的条目
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import { blobAt, REPO_ROOT, requireCheckout, UPSTREAM_DIR, upstreamLock } from './git.ts'
import { upstreamPathOf } from './paths.ts'

export interface ManifestEntry {
  upstreamPath: string
  upstreamBlob: string
  status: 'ported' | 'deprecated'
}
export type Manifest = Record<string, ManifestEntry>

interface RegistryItem { name: string, type: string }

const MANIFEST_FILE = resolve(REPO_ROOT, 'registry/manifest.json')

export function readManifest(file: string = MANIFEST_FILE): Manifest {
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as Manifest : {}
}

function writeManifest(manifest: Manifest): void {
  const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)))
  writeFileSync(MANIFEST_FILE, `${JSON.stringify(sorted, null, 2)}\n`)
}

export function readRegistryItems(): RegistryItem[] {
  return (JSON.parse(readFileSync(resolve(REPO_ROOT, 'registry/registry.json'), 'utf8')) as { items: RegistryItem[] }).items
}

/** 不联网的一致性检查：每个 registry 条目都在 manifest 里，路径对得上；manifest 不留已删条目。 */
export function checkManifest(items: RegistryItem[], manifest: Manifest): string[] {
  const errors: string[] = []
  const names = new Set(items.map(item => item.name))
  for (const item of items) {
    const entry = manifest[item.name]
    if (!entry)
      errors.push(`${item.name} 不在 registry/manifest.json 里，运行 pnpm upstream:manifest --sync`)
    else if (entry.upstreamPath !== upstreamPathOf(item))
      errors.push(`${item.name} 的 upstreamPath 应为 ${upstreamPathOf(item)}，实际是 ${entry.upstreamPath}`)
    else if (!/^[0-9a-f]{40}$/.test(entry.upstreamBlob))
      errors.push(`${item.name} 的 upstreamBlob 不是 40 位 hash`)
  }
  for (const name of Object.keys(manifest)) {
    if (!names.has(name))
      errors.push(`registry/manifest.json 里的 ${name} 已经没有对应的 registry 条目`)
  }
  return errors
}

function main(): void {
  const args = process.argv.slice(2)
  const items = readRegistryItems()
  const manifest = readManifest()

  if (args.includes('--check')) {
    const errors = checkManifest(items, manifest)
    if (errors.length > 0) {
      console.error(`manifest 检查失败：\n${errors.map(error => `  - ${error}`).join('\n')}`)
      process.exit(1)
    }
    process.stdout.write(`registry/manifest.json 和 registry 一致，共 ${items.length} 个条目\n`)
    return
  }

  const dir = requireCheckout(UPSTREAM_DIR)
  const { commit } = upstreamLock()

  if (args.includes('--sync') || args.includes('--refresh')) {
    const refresh = args.includes('--refresh') ? args[args.indexOf('--refresh') + 1] : undefined
    if (args.includes('--refresh') && !refresh) {
      console.error('用法：--refresh <条目名>')
      process.exit(1)
    }
    const changed: string[] = []
    for (const item of items) {
      if (manifest[item.name] && item.name !== refresh)
        continue
      const path = upstreamPathOf(item)
      const blob = blobAt(dir, commit, path)
      if (!blob) {
        console.error(`锁定提交 ${commit.slice(0, 7)} 里没有 ${path}（条目 ${item.name}）`)
        process.exit(1)
      }
      manifest[item.name] = { upstreamPath: path, upstreamBlob: blob, status: manifest[item.name]?.status ?? 'ported' }
      changed.push(item.name)
    }
    for (const name of Object.keys(manifest)) {
      if (!items.some(item => item.name === name)) {
        delete manifest[name]
        changed.push(`-${name}`)
      }
    }
    writeManifest(manifest)
    process.stdout.write(changed.length ? `已更新：${changed.join('、')}\n` : 'manifest 已是最新\n')
    return
  }

  if (args.includes('--verify')) {
    const stale = Object.entries(manifest)
      .filter(([, entry]) => entry.status === 'ported' && blobAt(dir, commit, entry.upstreamPath) !== entry.upstreamBlob)
      .map(([name, entry]) => `${name}（${entry.upstreamPath}）`)
    if (stale.length > 0) {
      console.error(`这些条目和锁定提交 ${commit.slice(0, 7)} 的上游文件不一致，需要同步：\n${stale.map(line => `  - ${line}`).join('\n')}`)
      process.exit(1)
    }
    process.stdout.write(`全部 ${Object.keys(manifest).length} 个条目都和锁定提交 ${commit.slice(0, 7)} 一致\n`)
    return
  }

  console.error('用法：manifest.ts --check | --sync | --refresh <name> | --verify')
  process.exit(1)
}

if (import.meta.filename === process.argv[1])
  main()
