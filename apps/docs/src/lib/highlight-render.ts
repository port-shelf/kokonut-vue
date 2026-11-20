/** 代码高亮的纯函数部分：不依赖 shiki，可以直接单测，也可以留在首屏包里。 */

export type SyntaxClass = 'k' | 's' | 't' | 'a' | 'c' | 'b'

/** shiki 主题里的颜色就是这些 CSS 变量；渲染时换成 docs.css 里的 `.k .s .t .a .c .b` 类，页面体积更小，亮暗色跟着 `--kv-syn-*` 走。 */
export const SYNTAX_COLORS: Record<SyntaxClass, string> = {
  k: 'var(--kv-syn-key)',
  s: 'var(--kv-syn-str)',
  t: 'var(--kv-syn-tag)',
  a: 'var(--kv-syn-attr)',
  c: 'var(--kv-syn-com)',
  b: 'var(--kv-code)',
}

const CLASS_OF_COLOR = new Map<string, SyntaxClass>(
  (Object.entries(SYNTAX_COLORS) as [SyntaxClass, string][]).map(([cls, color]) => [color, cls]),
)

export interface Token { content: string, color?: string }

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' }

export function escapeHtml(text: string): string {
  return text.replace(/[&<>]/g, ch => ESCAPES[ch]!)
}

/** 把按行分好的 token 渲染成 `<pre>` 里的 HTML：行之间用换行，没有对应类的颜色（默认前景）不加 span。 */
export function renderTokens(lines: readonly (readonly Token[])[]): string {
  return lines
    .map(line => line
      .map((token) => {
        const cls = token.color ? CLASS_OF_COLOR.get(token.color) : undefined
        const text = escapeHtml(token.content)
        return cls ? `<span class="${cls}">${text}</span>` : text
      })
      .join(''))
    .join('\n')
}

export type CodeLang = 'vue' | 'ts' | 'json' | 'bash'

/** registry 文件路径对应的高亮语言；不认识的返回 undefined（显示纯文本）。 */
export function langOfPath(path: string): CodeLang | undefined {
  const ext = path.slice(path.lastIndexOf('.') + 1).toLowerCase()
  if (ext === 'vue')
    return 'vue'
  if (ext === 'ts' || ext === 'mts')
    return 'ts'
  if (ext === 'json')
    return 'json'
  if (ext === 'sh')
    return 'bash'
  return undefined
}
