import type { ComputedRef } from 'vue'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import en from '../i18n/en.json'
import ja from '../i18n/ja.json'
import ko from '../i18n/ko.json'
import zh from '../i18n/zh.json'

export const LOCALES = ['en', 'zh', 'ja', 'ko'] as const
export type Locale = typeof LOCALES[number]
export type MessageKey = keyof typeof en

/** 语言菜单里显示的名字，用各自的语言写。 */
export const LOCALE_NAMES: Record<Locale, string> = {
  en: 'English',
  zh: '简体中文',
  ja: '日本語',
  ko: '한국어',
}

/** 顶栏按钮上的短名字。 */
export const LOCALE_SHORT: Record<Locale, string> = {
  en: 'EN',
  zh: '中文',
  ja: '日本語',
  ko: '한국어',
}

/** <html lang> 用的 BCP 47 标签。 */
export const LOCALE_TAGS: Record<Locale, string> = {
  en: 'en',
  zh: 'zh-CN',
  ja: 'ja',
  ko: 'ko',
}

const MESSAGES: Record<Locale, Partial<Record<MessageKey, string>>> = { en, zh, ja, ko }

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value)
}

/** 取一条界面文案；缺译时退回英文（缺了哪些由 i18n 检查脚本报告，T6）。 */
export function translate(locale: Locale, key: MessageKey, params: Record<string, string | number> = {}): string {
  const template = MESSAGES[locale][key] ?? en[key]
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`))
}

/** 按 navigator.language 选一个语言，挑不出来就用英文。 */
export function pickLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const base = language.toLowerCase().split('-')[0]
    if (isLocale(base))
      return base
  }
  return 'en'
}

/** 分类名的文案键，如 buttons → category.buttons。 */
export function categoryKey(slug: string): MessageKey {
  return `category.${slug}` as MessageKey
}

export interface TextPart {
  text: string
  code: boolean
}

/** 把文案里的参数渲染成行内代码：参数值用 \u0000 包起来，再按它拆成普通文字和代码两种片段。 */
export function withCode(t: I18n['t'], key: MessageKey, values: Record<string, string>): TextPart[] {
  const marked = t(key, Object.fromEntries(Object.entries(values).map(([name, value]) => [name, `\u0000${value}\u0000`])))
  return marked.split('\u0000').map((text, i) => ({ text, code: i % 2 === 1 }))
}

export interface I18n {
  locale: ComputedRef<Locale>
  t: (key: MessageKey, params?: Record<string, string | number>) => string
}

export function useI18n(): I18n {
  const route = useRoute()
  const locale = computed<Locale>(() => isLocale(route.params.locale) ? route.params.locale : 'en')
  return {
    locale,
    t: (key, params) => translate(locale.value, key, params),
  }
}
