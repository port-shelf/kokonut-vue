/**
 * 检查文档站四种语言的文案是否齐全、一致（FR-7）。
 *
 *   node scripts/i18n/check.ts                          全部检查，有任何问题都失败
 *   node scripts/i18n/check.ts --allow-missing-content  组件文案缺译只报告、不失败（T17 翻译完成前用）
 *
 * 界面文案（apps/docs/i18n/<locale>.json）：
 * - 每种语言的键必须和 en 完全一致，不能缺、不能多，值不能为空；
 * - 占位符（{count} 这类）必须和 en 一致，否则替换后会漏掉或多出内容。
 *
 * 组件文案（apps/docs/content/<locale>/<category>/<slug>.json）：
 * - en 必须覆盖 catalog.json 里的每个组件，且有 title、description、keywords；
 * - 其他语言只能有 description 和 keywords（组件名不翻译），不能有 catalog 里没有的组件。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import process from 'node:process'

export const LOCALES = ['en', 'zh', 'ja', 'ko'] as const
const TRANSLATED_FIELDS = new Set(['description', 'keywords'])
const EN_FIELDS = new Set(['title', 'description', 'keywords', 'icon'])

export interface CheckResult {
  /** 一定要修的问题。 */
  errors: string[]
  /** 组件文案缺译：T17 之前允许存在。 */
  missingContent: string[]
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]!).sort()
}

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, 'utf8'))
}

function listJson(dir: string): string[] {
  if (!existsSync(dir))
    return []
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter(file => file.endsWith('.json'))
    .map(file => file.split('\\').join('/'))
}

function checkUi(docsDir: string, errors: string[]): void {
  const dir = join(docsDir, 'i18n')
  const en = readJson(join(dir, 'en.json')) as Record<string, string>
  for (const locale of LOCALES) {
    const file = join(dir, `${locale}.json`)
    if (!existsSync(file)) {
      errors.push(`i18n/${locale}.json 不存在`)
      continue
    }
    const messages = readJson(file) as Record<string, unknown>
    for (const key of Object.keys(en)) {
      const value = messages[key]
      if (value === undefined)
        errors.push(`i18n/${locale}.json 缺少 ${key}`)
      else if (typeof value !== 'string' || (value.trim() === '' && en[key]!.trim() !== ''))
        errors.push(`i18n/${locale}.json 的 ${key} 是空的`)
      else if (placeholders(value).join() !== placeholders(en[key]!).join())
        errors.push(`i18n/${locale}.json 的 ${key} 占位符应为 [${placeholders(en[key]!).join(', ')}]，实际是 [${placeholders(value).join(', ')}]`)
    }
    for (const key of Object.keys(messages)) {
      if (!(key in en))
        errors.push(`i18n/${locale}.json 多了 en 里没有的 ${key}`)
    }
  }
}

function checkContent(docsDir: string, result: CheckResult): void {
  const contentDir = join(docsDir, 'content')
  const catalog = readJson(join(contentDir, 'catalog.json')) as { categories: Array<{ slug: string, items: string[] }> }
  const expected = new Set(catalog.categories.flatMap(category => category.items.map(slug => `${category.slug}/${slug}.json`)))

  for (const locale of LOCALES) {
    const dir = join(contentDir, locale)
    const present = new Set(listJson(dir))
    for (const file of present) {
      if (!expected.has(file)) {
        result.errors.push(`content/${locale}/${file} 不在 catalog.json 里`)
        continue
      }
      const data = readJson(join(dir, file)) as Record<string, unknown>
      const allowed = locale === 'en' ? EN_FIELDS : TRANSLATED_FIELDS
      for (const field of Object.keys(data)) {
        if (!allowed.has(field))
          result.errors.push(`content/${locale}/${file} 不应有 ${field}${field === 'title' ? '（组件名不翻译，只写在 en 里）' : ''}`)
      }
      const required = locale === 'en' ? ['title', 'description', 'keywords'] : ['description', 'keywords']
      for (const field of required) {
        const value = data[field]
        const empty = field === 'keywords' ? !Array.isArray(value) || value.length === 0 : typeof value !== 'string' || value.trim() === ''
        if (empty)
          result.errors.push(`content/${locale}/${file} 的 ${field} 缺失或为空`)
      }
    }
    for (const file of expected) {
      if (present.has(file))
        continue
      if (locale === 'en')
        result.errors.push(`content/en/${file} 缺失：英文文案由 scripts/upstream/extract-content.ts 生成`)
      else
        result.missingContent.push(`content/${locale}/${file}`)
    }
  }
}

export function checkI18n(docsDir: string): CheckResult {
  const result: CheckResult = { errors: [], missingContent: [] }
  checkUi(docsDir, result.errors)
  checkContent(docsDir, result)
  return result
}

function main(): void {
  const docsDir = resolve(import.meta.dirname, '../../apps/docs')
  const allowMissing = process.argv.includes('--allow-missing-content')
  const { errors, missingContent } = checkI18n(docsDir)

  if (missingContent.length > 0) {
    const byLocale = Object.fromEntries(LOCALES.slice(1).map(locale => [locale, missingContent.filter(file => file.startsWith(`content/${locale}/`)).length]))
    const summary = Object.entries(byLocale).map(([locale, count]) => `${locale} ${count}`).join('，')
    const message = `组件文案缺译（${summary}）`
    if (allowMissing)
      process.stdout.write(`${message}：T17 翻译前允许\n`)
    else
      errors.push(`${message}，例如 ${missingContent.slice(0, 3).join('、')}`)
  }

  if (errors.length > 0) {
    console.error(`i18n 检查失败：\n${errors.map(error => `  - ${error}`).join('\n')}`)
    process.exit(1)
  }
  process.stdout.write(`i18n 检查通过：${relative(process.cwd(), docsDir) || '.'}\n`)
}

if (import.meta.filename === process.argv[1])
  main()
