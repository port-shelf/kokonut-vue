import { describe, expect, it } from 'vitest'
import en from '../i18n/en.json'
import zh from '../i18n/zh.json'
import { categoryKey, pickLocale, translate } from './i18n'

describe('界面文案', () => {
  it('替换参数，没传的参数原样保留', () => {
    expect(translate('zh', 'home.browse', { count: 116 })).toBe('浏览 116 个组件')
    expect(translate('ja', 'home.browse', { count: 116 })).toBe('116個のコンポーネントを見る')
    expect(translate('ko', 'home.browse', { count: 116 })).toBe('컴포넌트 116개 보기')
    expect(translate('en', 'theme.label', {})).toBe('Theme: {theme}')
  })

  it('中文和英文的键一一对应', () => {
    expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort())
  })

  it('每个分类都有名字', () => {
    for (const slug of ['ai', 'backgrounds', 'cards', 'navigation', 'inputs', 'media', 'feedback', 'texts', 'buttons'])
      expect(en[categoryKey(slug)]).toBeTruthy()
  })

  it('按浏览器语言挑语言，挑不出来用英文', () => {
    expect(pickLocale(['zh-CN', 'en'])).toBe('zh')
    expect(pickLocale(['fr-FR', 'ko-KR'])).toBe('ko')
    expect(pickLocale(['fr-FR'])).toBe('en')
    expect(pickLocale([])).toBe('en')
  })
})
