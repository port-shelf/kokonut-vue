/**
 * `shadcn-vue build` 之后运行（FR-5）：
 * 1. 确认每个条目都输出了 JSON，并且每个文件都带上了内容。
 *    shadcn-vue build 遇到不合法的条目只打日志、跳过，不会让命令失败，所以这里补一道检查。
 * 2. 生成 llms.txt。
 *
 *   node scripts/registry/postbuild.ts <输出目录>
 */
import type { RegistryJson } from './llms.ts'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import { renderLlmsTxt } from './llms.ts'

const outputDir = process.argv[2]
if (!outputDir) {
  console.error('用法：node scripts/registry/postbuild.ts <输出目录>')
  process.exit(1)
}

const registryFile = resolve(import.meta.dirname, '../../registry/registry.json')
const registry = JSON.parse(readFileSync(registryFile, 'utf8')) as RegistryJson
const out = resolve(process.cwd(), outputDir)
const problems: string[] = []

for (const { name } of registry.items) {
  const file = resolve(out, 'r', `${name}.json`)
  if (!existsSync(file)) {
    problems.push(`${name}: 没有输出 r/${name}.json`)
    continue
  }
  const built = JSON.parse(readFileSync(file, 'utf8')) as { files?: Array<{ path: string, content?: string }> }
  for (const entry of built.files ?? []) {
    if (!entry.content)
      problems.push(`${name}: ${entry.path} 没有内容`)
  }
}

if (problems.length > 0) {
  console.error(`registry 构建结果不完整：\n${problems.map(problem => `  - ${problem}`).join('\n')}`)
  process.exit(1)
}

writeFileSync(resolve(out, 'llms.txt'), renderLlmsTxt(registry))
process.stdout.write(`已确认 ${registry.items.length} 个条目，并写入 llms.txt\n`)
