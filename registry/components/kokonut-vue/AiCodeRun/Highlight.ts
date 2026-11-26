import type { FunctionalComponent, VNodeArrayChildren } from 'vue'
import { h } from 'vue'

/** Comments, strings, keywords, numbers and calls, in that order. */
const TOKEN
  = /(#.*$)|(f?"[^"]*"|f?'[^']*')|\b(import|from|as|def|return|for|in|if|else|with|lambda|None|True|False)\b|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_]\w*)(?=\()/g

/** Splits a line of Python into coloured spans, as bare text and spans with no whitespace between. */
export const Highlight: FunctionalComponent<{ line: string }> = (props) => {
  const { line } = props
  const out: VNodeArrayChildren = []
  let last = 0
  for (const m of line.matchAll(TOKEN)) {
    const at = m.index ?? 0
    if (at > last) {
      out.push(line.slice(last, at))
    }
    let tone = 'text-blue-600 dark:text-blue-400'
    if (m[1]) {
      tone = 'text-zinc-500 dark:text-zinc-400'
    }
    else if (m[2]) {
      tone = 'text-emerald-700 dark:text-emerald-400'
    }
    else if (m[3]) {
      tone = 'text-violet-600 dark:text-violet-400'
    }
    else if (m[4]) {
      tone = 'text-amber-700 dark:text-amber-400'
    }
    out.push(h('span', { class: tone, key: at }, m[0]))
    last = at + m[0].length
  }
  if (last < line.length) {
    out.push(line.slice(last))
  }
  out.push(line ? '' : ' ')
  return out
}
Highlight.props = ['line']
