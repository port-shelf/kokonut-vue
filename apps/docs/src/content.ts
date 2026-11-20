/**
 * 文档站的数据：组件目录（content/catalog.json）、各语言文案（content/<locale>/<category>/<slug>.json）
 * 和 registry（registry/registry.json，判断哪些组件已经移植、装了哪些依赖）。
 */
import type { Locale } from './i18n'
import registry from '../../../registry/registry.json'
import catalog from '../content/catalog.json'
import propsFile from '../content/props.json'

export interface ComponentCopy {
  title: string
  description: string
  keywords: string[]
  icon?: string
}

export interface CatalogItem {
  slug: string
  category: string
  /** 组件编号，如 BT-05：分类前缀加在分类里的位置。 */
  code: string
  /** 在全部 116 个里的位置，用来算上一个和下一个。 */
  index: number
}

export interface Category {
  slug: string
  code: string
  items: CatalogItem[]
}

export interface RegistryItem {
  name: string
  type: string
  description: string
  dependencies?: string[]
  registryDependencies?: string[]
  files: Array<{ path: string, type: string }>
}

export interface PropRow { name: string, type: string, default?: string, required: boolean, description: string }
export interface EventRow { name: string, payload?: string, description: string }
export interface SlotRow { name: string, props?: string, description: string }
/** 组件的属性、事件、插槽（scripts/registry/meta.ts 生成的 content/props.json）。 */
export interface ComponentApi { props: PropRow[], events: EventRow[], slots: SlotRow[] }

const apis = propsFile as Record<string, ComponentApi>

/** 属性表数据；没有元数据（还没移植）时返回 undefined。 */
export function apiOf(item: CatalogItem): ComponentApi | undefined {
  return apis[item.slug]
}

const copies = import.meta.glob<ComponentCopy>('../content/*/*/*.json', { eager: true, import: 'default' })

let position = 0
export const categories: Category[] = catalog.categories.map(category => ({
  slug: category.slug,
  code: category.code,
  items: category.items.map((slug, i) => ({
    slug,
    category: category.slug,
    code: `${category.code}-${String(i + 1).padStart(2, '0')}`,
    index: position++,
  })),
}))

export const allItems: CatalogItem[] = categories.flatMap(category => category.items)

const registryItems = new Map((registry.items as RegistryItem[]).map(item => [item.name, item]))

export function findItem(category: string, slug: string): CatalogItem | undefined {
  return categories.find(c => c.slug === category)?.items.find(item => item.slug === slug)
}

/** 组件文案：组件名只在 en 里（不翻译），描述和关键词按语言取，缺译时退回英文。 */
export function copyOf(item: CatalogItem, locale: Locale): ComponentCopy {
  const base = copies[`../content/en/${item.category}/${item.slug}.json`]
  if (!base)
    throw new Error(`缺少英文文案：${item.category}/${item.slug}`)
  const localized = locale === 'en' ? undefined : copies[`../content/${locale}/${item.category}/${item.slug}.json`] as Partial<ComponentCopy> | undefined
  return {
    ...base,
    description: localized?.description ?? base.description,
    keywords: localized?.keywords ?? base.keywords,
  }
}

/** 这个组件已经移植、能从 registry 安装时返回它的条目。 */
export function registryItemOf(item: CatalogItem): RegistryItem | undefined {
  return registryItems.get(item.slug)
}

export function neighbours(item: CatalogItem): { prev?: CatalogItem, next?: CatalogItem } {
  return { prev: allItems[item.index - 1], next: allItems[item.index + 1] }
}

/** 搜索：编号、名字、描述和关键词里包含所有词才算匹配。 */
export function matches(item: CatalogItem, locale: Locale, query: string): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0)
    return true
  const copy = copyOf(item, locale)
  const haystack = [item.code, item.slug, copy.title, copy.description, ...copy.keywords].join(' ').toLowerCase()
  return words.every(word => haystack.includes(word))
}

/** 组件目录名：hold-button → HoldButton，和 registry/components/kokonut-vue/<Name>/ 一致。 */
export function pascalName(slug: string): string {
  return slug.split('-').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join('')
}
