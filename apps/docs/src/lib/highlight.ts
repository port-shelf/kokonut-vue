import type { HighlighterCore } from 'shiki/core'
import type { CodeLang } from './highlight-render'
import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import { renderTokens, SYNTAX_COLORS } from './highlight-render'

/**
 * 只在需要时动态 import 本文件（构建预渲染和点开代码标签页），shiki 不进首屏包。
 * 主题的颜色直接写成 `--kv-syn-*` 变量（再由 renderTokens 换成类名），所以亮暗色切换不需要两套主题。
 */
const THEME = {
  name: 'kokonut-vue',
  type: 'light' as const,
  fg: 'var(--kv-fg)',
  bg: 'var(--kv-card)',
  settings: [
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: SYNTAX_COLORS.c } },
    { scope: ['keyword', 'storage', 'keyword.operator.expression', 'keyword.control', 'punctuation.definition.template-expression'], settings: { foreground: SYNTAX_COLORS.k } },
    { scope: ['string', 'punctuation.definition.string', 'support.type.property-name.json'], settings: { foreground: SYNTAX_COLORS.s } },
    { scope: ['entity.name.tag', 'punctuation.definition.tag', 'support.class.component'], settings: { foreground: SYNTAX_COLORS.t } },
    { scope: ['entity.other.attribute-name', 'entity.name.type', 'support.type', 'entity.other.inherited-class', 'constant.numeric', 'constant.language', 'variable.language'], settings: { foreground: SYNTAX_COLORS.a } },
    { scope: ['support.function.builtin.shell', 'entity.name.command.shell', 'support.function.shell'], settings: { foreground: SYNTAX_COLORS.b } },
  ],
}

let highlighter: Promise<HighlighterCore> | undefined

function load(): Promise<HighlighterCore> {
  highlighter ??= createHighlighterCore({
    themes: [THEME],
    langs: [
      import('shiki/langs/vue.mjs'),
      import('shiki/langs/typescript.mjs'),
      import('shiki/langs/json.mjs'),
      import('shiki/langs/shellscript.mjs'),
    ],
    // JS 引擎：不带 Oniguruma 的 wasm。
    engine: createJavaScriptRegexEngine(),
  })
  return highlighter
}

/** 返回可以直接放进 `<pre>` 的 HTML（只有 span.k/s/t/a/c/b）。 */
export async function highlight(code: string, lang: CodeLang): Promise<string> {
  const hl = await load()
  const lines = hl.codeToTokensBase(code, { lang, theme: 'kokonut-vue' })
  return renderTokens(lines)
}
