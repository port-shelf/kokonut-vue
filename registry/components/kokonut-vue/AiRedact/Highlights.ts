import type { FunctionalComponent, VNode } from 'vue'
import type { RedactMatch } from '.'
import { h } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { keepKey } from './utils'

interface HighlightsProps {
  text: string
  matches: RedactMatch[]
  kept: Set<string>
  /** The token whose chip is hovered or focused, lit up in the text. */
  pointed: string | null
}

/**
 * The composer text with each match in a `mark`, drawn under the transparent
 * textarea. Rendered in one go, with the trailing zero-width space, so no
 * template whitespace leaks into the `whitespace-pre-wrap` layer.
 */
export const Highlights: FunctionalComponent<HighlightsProps> = (props) => {
  const out: (string | RedactMatch)[] = []
  let at = 0
  for (const m of props.matches) {
    out.push(props.text.slice(at, m.start), m)
    at = m.end
  }
  out.push(props.text.slice(at))
  const nodes: (string | VNode)[] = out.map(part =>
    typeof part === 'string'
      ? part
      : h(
          'mark',
          {
            key: part.start,
            class: cn(
              'rounded-[3px] text-transparent transition-[background-color,box-shadow] duration-150 [box-decoration-break:clone]',
              props.kept.has(keepKey(part))
                ? 'bg-transparent underline decoration-zinc-400 decoration-dotted underline-offset-4'
                : 'bg-orange-500/[0.16] dark:bg-orange-400/20',
              props.pointed === part.token
              && (props.kept.has(keepKey(part))
                ? 'bg-zinc-900/[0.07] dark:bg-white/10'
                : 'bg-orange-500/30 shadow-[0_0_0_1px_rgb(249_115_22/0.45)] dark:bg-orange-400/35'),
            ),
          },
          part.value,
        ),
  )
  nodes.push('​')
  return nodes as unknown as VNode[]
}
Highlights.props = ['text', 'matches', 'kept', 'pointed']
