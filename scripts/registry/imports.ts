import { babelParse, parse as parseSfc } from '@vue/compiler-sfc'

/** 源码里引用 registry 内部文件的前缀，见 registry/items.ts 顶部说明。 */
export const REGISTRY_PREFIX = '@/registry/kokonut-vue/'

/** 由使用方项目提供、不写进 dependencies 的包。 */
const PROVIDED_PACKAGES = new Set(['vue'])

/** 取出一个 .ts 或 .vue 文件里所有 import / export from / 动态 import 的模块名。 */
export function extractImports(source: string, filename: string): string[] {
  const scripts: string[] = []
  if (filename.endsWith('.vue')) {
    const { descriptor, errors } = parseSfc(source, { filename })
    if (errors.length > 0) {
      const error = errors[0]!
      const loc = 'loc' in error && error.loc ? `:${error.loc.start.line}:${error.loc.start.column}` : ''
      throw new Error(`${filename}${loc}: ${error.message}`)
    }
    for (const block of [descriptor.script, descriptor.scriptSetup]) {
      if (block)
        scripts.push(block.content)
    }
  }
  else {
    scripts.push(source)
  }

  const found = new Set<string>()
  for (const code of scripts) {
    const ast = babelParse(code, { sourceType: 'module', plugins: ['typescript'] })
    walk(ast.program, (node) => {
      const source = node.type === 'ImportDeclaration' || node.type === 'ExportAllDeclaration' || node.type === 'ExportNamedDeclaration'
        ? node.source
        : node.type === 'ImportExpression' || (node.type === 'CallExpression' && node.callee?.type === 'Import')
          ? (node.source ?? node.arguments?.[0])
          : undefined
      if (source?.type === 'StringLiteral')
        found.add(source.value)
    })
  }
  return [...found]
}

interface AstNode {
  type: string
  [key: string]: any
}

function walk(node: AstNode, visit: (node: AstNode) => void): void {
  visit(node)
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) {
      for (const child of value) {
        if (child && typeof child.type === 'string')
          walk(child, visit)
      }
    }
    else if (value && typeof value === 'object' && typeof value.type === 'string') {
      walk(value as AstNode, visit)
    }
  }
}

export type ImportKind
  = | { kind: 'package', name: string }
    | { kind: 'provided' }
    | { kind: 'utils' }
    | { kind: 'ui', name: string }
    | { kind: 'local', path: string }
    | { kind: 'invalid', reason: string }

/**
 * 判断一个模块名属于哪一类。`fromFile` 是引用方相对 registry/ 的路径，用来解析相对路径。
 * local 的 path 是相对 registry/、不带扩展名的路径，由调用方去匹配条目里的文件。
 */
export function classifyImport(specifier: string, fromFile: string): ImportKind {
  if (specifier.startsWith('.')) {
    const dir = fromFile.split('/').slice(0, -1)
    for (const part of specifier.split('/')) {
      if (part === '..')
        dir.pop()
      else if (part !== '.')
        dir.push(part)
    }
    return { kind: 'local', path: dir.join('/') }
  }

  if (specifier.startsWith(REGISTRY_PREFIX)) {
    const rest = specifier.slice(REGISTRY_PREFIX.length)
    if (rest === 'lib/utils')
      return { kind: 'utils' }
    if (rest.startsWith('ui/')) {
      const name = rest.split('/')[1]
      return name ? { kind: 'ui', name } : { kind: 'invalid', reason: 'ui 后面缺少组件名' }
    }
    return { kind: 'local', path: rest }
  }

  if (specifier.startsWith('@/') || specifier.startsWith('~/') || specifier.startsWith('#'))
    return { kind: 'invalid', reason: `不认识的别名，registry 内部文件请写成 ${REGISTRY_PREFIX}...` }
  if (specifier.startsWith('node:'))
    return { kind: 'invalid', reason: '组件在浏览器里运行，不能引用 Node 内置模块' }

  const parts = specifier.split('/')
  const name = specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]!
  return PROVIDED_PACKAGES.has(name) ? { kind: 'provided' } : { kind: 'package', name }
}
