/**
 * 用 vue-component-meta 从组件源码提取属性、事件和插槽，写入 apps/docs/content/props.json（FR-6）。
 * 说明文字取自源码里的英文 JSDoc，四种语言都显示英文（FR-7）。
 *
 *   node scripts/registry/meta.ts          写入 apps/docs/content/props.json
 *   node scripts/registry/meta.ts --check  只校验 props.json 是最新的（接在 pnpm registry:check 里）
 *
 * 提取规则：
 * - 每个 registry:component 条目取主组件文件：文件名和所在目录同名的那个 .vue（HoldButton/HoldButton.vue）。
 * - 属性：只保留组件自己用 defineProps 声明的。vue-component-meta 把 key、ref、style、onVue:* 等
 *   Vue 内置和 HTML 全局属性标成 global，这些丢掉；`class` 也是 global，但组件自己声明了它
 *   （为了让 cn() 合并）就保留，类型显示成 HTMLAttributes['class']。
 * - 类型：去掉可选属性自带的 `| undefined`，双引号字面量改单引号；`HoldButtonVariant` 这类别名展开成它的字面量联合；
 *   超过 6 项的联合只留前 5 项加 `…`。默认值是源码里的写法（字符串用单引号，函数默认值显示它引用的常量名）。
 * - 事件：vue-component-meta 拿不到 defineEmits 里的 JSDoc，这里用 TypeScript 读源码补上；载荷写成 `id: string`，没有载荷则省略。
 * - 插槽：名称和 JSDoc；有作用域参数时写成 `{ item: StackNotification }`。
 * - 顺序：组件按 slug 排序，属性、事件、插槽按源码里的声明顺序。
 */
import type { RegistryItemSource } from '../../registry/items.ts'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, posix, resolve } from 'node:path'
import process from 'node:process'
import { compileScript, parse, registerTS } from '@vue/compiler-sfc'
import ts from 'typescript'
import { items } from '../../registry/items.ts'

const REPO_ROOT = resolve(import.meta.dirname, '../..')
const REGISTRY_ROOT = resolve(REPO_ROOT, 'registry')
export const PROPS_FILE = resolve(REPO_ROOT, 'apps/docs/content/props.json')

/** 联合超过这么多项就截断。 */
const MAX_UNION = 6

export interface PropMeta { name: string, type: string, default?: string, required: boolean, description: string }
export interface EventMeta { name: string, payload?: string, description: string }
export interface SlotMeta { name: string, props?: string, description: string }
export interface ComponentMeta { props: PropMeta[], events: EventMeta[], slots: SlotMeta[] }
export type PropsFile = Record<string, ComponentMeta>

/** 按顶层的 ` | ` 拆联合，括号、尖括号、引号里的不拆。 */
export function splitUnion(type: string): string[] {
  const parts: string[] = []
  let depth = 0
  let quote = ''
  let start = 0
  for (let i = 0; i < type.length; i++) {
    const ch = type[i]!
    if (quote) {
      if (ch === quote)
        quote = ''
    }
    else if (ch === '"' || ch === '\'' || ch === '`') {
      quote = ch
    }
    else if ('([{<'.includes(ch)) {
      depth++
    }
    else if (')]}>'.includes(ch) && !(ch === '>' && type[i - 1] === '=')) {
      depth--
    }
    else if (ch === '|' && depth === 0 && type[i - 1] === ' ' && type[i + 1] === ' ') {
      parts.push(type.slice(start, i - 1))
      start = i + 2
    }
  }
  parts.push(type.slice(start))
  return parts
}

/** 整个类型被一对括号包住时去掉它们：`(a) => b` 这种不算。 */
function unwrapParens(type: string): string {
  if (!type.startsWith('(') || !type.endsWith(')'))
    return type
  let depth = 0
  for (let i = 0; i < type.length; i++) {
    if (type[i] === '(')
      depth++
    else if (type[i] === ')')
      depth--
    if (depth === 0 && i < type.length - 1)
      return type
  }
  const inner = type.slice(1, -1)
  return splitUnion(inner).length > 1 ? type : inner
}

const TYPE_ALIASES: Record<string, string> = {
  ClassValue: 'HTMLAttributes[\'class\']',
}

/** 把 vue-component-meta 给的类型串整理成文档里显示的样子。`expanded` 是别名展开后的字面量联合（没有就不传）。 */
export function normalizeType(type: string, options: { optional?: boolean, expanded?: string[] } = {}): string {
  let members = splitUnion(type.trim())
  if (options.optional !== false)
    members = members.filter(member => member !== 'undefined')
  if (members.length === 1 && options.expanded?.length)
    members = options.expanded
  members = members.map(member => TYPE_ALIASES[member] ?? unwrapParens(member).replace(/"([^"\\]*)"/g, '\'$1\''))
  if (members.length > MAX_UNION)
    members = [...members.slice(0, MAX_UNION - 1), '…']
  return members.length === 0 ? 'undefined' : members.join(' | ')
}

/** 默认值：undefined 和 vue-component-meta 对没默认值的 `unknown` 占位都不显示，字符串改单引号。 */
export function normalizeDefault(value: string | undefined): string | undefined {
  if (value === undefined || value === 'undefined' || value === 'unknown')
    return undefined
  return value.replace(/"([^"\\]*)"/g, '\'$1\'')
}

function cleanText(text: string | undefined): string {
  return (text ?? '').replace(/\s*\n\s*/g, ' ').trim()
}

/** `[id: string]` → `id: string`；`[]` → 没有载荷。 */
export function normalizePayload(type: string): string | undefined {
  const inner = type.trim().replace(/^\[/, '').replace(/\]$/, '').trim()
  return inner ? inner.replace(/ \| undefined(?=,|$)/g, '').replace(/"([^"\\]*)"/g, '\'$1\'') : undefined
}

/** 作用域插槽的参数类型：`{ item: X; }` → `{ item: X }`；没有参数（any）返回 undefined。 */
export function normalizeSlotProps(type: string): string | undefined {
  if (type === 'any' || type === 'unknown' || type === '{}')
    return undefined
  return type.replace(/;\s*\}/g, ' }').replace(/;\s*/g, ', ')
}

/** 稳定输出：组件按 slug 排序，其余保持传入顺序。 */
export function serializeProps(data: PropsFile): string {
  const sorted: PropsFile = {}
  for (const slug of Object.keys(data).sort())
    sorted[slug] = data[slug]!
  return `${JSON.stringify(sorted, null, 2)}\n`
}

/** props.json 是否需要重写。 */
export function isStale(current: string | undefined, next: string): boolean {
  return current !== next
}

/** 每个 registry:component 条目的主组件文件（相对 registry/）。 */
export function mainComponentFile(source: RegistryItemSource): string | undefined {
  return source.files.find((file) => {
    if (!file.path.endsWith('.vue'))
      return false
    const parts = file.path.split('/')
    return parts.length >= 2 && parts.at(-1) === `${parts.at(-2)}.vue`
  })?.path
}

/** 读 defineEmits<{ ... }>() 类型字面量里每个事件的 JSDoc。 */
export function emitDescriptions(scriptSource: string): Map<string, string> {
  const result = new Map<string, string>()
  const file = ts.createSourceFile('x.ts', scriptSource, ts.ScriptTarget.Latest, true)
  const docOf = (node: ts.Node): string => {
    const docs = (node as unknown as { jsDoc?: ts.JSDoc[] }).jsDoc
    const last = docs?.at(-1)
    return last ? cleanText(ts.getTextOfJSDocComment(last.comment)) : ''
  }
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'defineEmits') {
      const literal = node.typeArguments?.[0]
      if (literal && ts.isTypeLiteralNode(literal)) {
        for (const member of literal.members) {
          if (ts.isPropertySignature(member) && (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))) {
            result.set(member.name.text, docOf(member))
          }
          else if (ts.isCallSignatureDeclaration(member)) {
            const first = member.parameters[0]?.type
            if (first && ts.isLiteralTypeNode(first) && ts.isStringLiteral(first.literal))
              result.set(first.literal.text, docOf(member))
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return result
}

/** An `update:<x>` event without its own doc falls back to the description of the prop `<x>` (a `defineModel` / `v-model` pair). */
export function fillModelEventDescriptions<E extends { name: string, description: string }>(events: E[], props: { name: string, description: string }[]): E[] {
  return events.map((event) => {
    if (event.description || !event.name.startsWith('update:'))
      return event
    const prop = props.find(p => p.name === event.name.slice('update:'.length))
    return prop?.description ? { ...event, description: prop.description } : event
  })
}

interface RawProp { name: string, type: string, default?: string, required: boolean, global: boolean, description: string, schema?: unknown }

/** 别名（HoldButtonVariant）展开：schema 是全为字符串字面量的枚举时返回字面量列表。 */
function expandedLiterals(prop: RawProp): string[] | undefined {
  const schema = prop.schema as { kind?: string, schema?: unknown[] } | undefined
  if (schema?.kind !== 'enum' || !Array.isArray(schema.schema))
    return undefined
  const members = schema.schema.filter(member => member !== 'undefined')
  return members.length > 1 && members.every(member => typeof member === 'string' && member.startsWith('"'))
    ? (members as string[])
    : undefined
}

async function extract(): Promise<{ data: PropsFile, errors: string[] }> {
  const { createChecker } = await import('vue-component-meta')
  const checker = createChecker(resolve(REPO_ROOT, 'tsconfig.json'), { forceUseTs: true, schema: true as never })
  registerTS(() => ts)
  const errors: string[] = []
  const data: PropsFile = {}

  for (const source of items.filter(item => item.type === 'registry:component')) {
    const relative = mainComponentFile(source)
    if (!relative) {
      errors.push(`${source.name}: 找不到主组件文件（<Name>/<Name>.vue）`)
      continue
    }
    const absolute = resolve(REGISTRY_ROOT, relative)
    if (!existsSync(absolute)) {
      errors.push(`${source.name}: 文件不存在 ${relative}`)
      continue
    }
    const meta = checker.getComponentMeta(absolute)
    const code = readFileSync(absolute, 'utf8')
    const { descriptor } = parse(code, { filename: absolute })
    const declared = new Set<string>()
    if (descriptor.scriptSetup) {
      const compiled = compileScript(descriptor, { id: source.name, fs: { fileExists: ts.sys.fileExists, readFile: ts.sys.readFile, realpath: ts.sys.realpath } })
      for (const [name, kind] of Object.entries(compiled.bindings ?? {})) {
        if (kind === 'props')
          declared.add(name)
      }
    }
    const emitDocs = emitDescriptions(descriptor.scriptSetup?.content ?? '')

    const props: PropMeta[] = (meta.props as RawProp[])
      .filter(prop => declared.has(prop.name) || !prop.global)
      .map((prop) => {
        const def = normalizeDefault(prop.default)
        return {
          name: prop.name,
          type: normalizeType(prop.type, { expanded: expandedLiterals(prop) }),
          ...(def === undefined ? {} : { default: def }),
          required: prop.required,
          description: cleanText(prop.description),
        }
      })
    const rawEvents: EventMeta[] = meta.events.map((event) => {
      const payload = normalizePayload(event.type)
      return { name: event.name, ...(payload ? { payload } : {}), description: emitDocs.get(event.name) ?? cleanText(event.description) }
    })
    const events = fillModelEventDescriptions(rawEvents, props)
    const slots: SlotMeta[] = meta.slots.map((slot) => {
      const props = normalizeSlotProps(slot.type)
      return { name: slot.name, ...(props ? { props } : {}), description: cleanText(slot.description) }
    })
    data[source.name] = { props, events, slots }
  }
  return { data, errors }
}

async function main(): Promise<void> {
  const check = process.argv.includes('--check')
  const { data, errors } = await extract()
  if (errors.length > 0) {
    console.error(`props 提取失败：\n${errors.map(error => `  - ${error}`).join('\n')}`)
    process.exit(1)
  }
  const json = serializeProps(data)
  const current = existsSync(PROPS_FILE) ? readFileSync(PROPS_FILE, 'utf8') : undefined
  if (check) {
    if (isStale(current, json)) {
      console.error('apps/docs/content/props.json 不是最新的，请运行 pnpm registry:meta')
      process.exit(1)
    }
    process.stdout.write(`apps/docs/content/props.json 是最新的，共 ${Object.keys(data).length} 个组件\n`)
    return
  }
  mkdirSync(dirname(PROPS_FILE), { recursive: true })
  writeFileSync(PROPS_FILE, json)
  process.stdout.write(`已写入 ${posix.relative(REPO_ROOT, PROPS_FILE)}，共 ${Object.keys(data).length} 个组件\n`)
}

if (import.meta.filename === process.argv[1])
  await main()
