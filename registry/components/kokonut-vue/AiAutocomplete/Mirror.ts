import type { FunctionalComponent, VNode } from 'vue'
import { h } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'

const WORDS = /\s*\S+\s*/g
const ZWSP = '​'

interface MirrorProps {
  value: string
  ghost: string
  /** Bumped for each new suggestion so its words fade in once. */
  batch: number
  showGhost: boolean
}

/**
 * The text and its suggestion, drawn under the transparent textarea. Built
 * in one render function so no template whitespace leaks into the
 * `whitespace-pre-wrap` layer.
 */
export const Mirror: FunctionalComponent<MirrorProps> = (props) => {
  const nodes: (string | VNode)[] = [
    h('span', { class: 'text-transparent' }, props.value || ZWSP),
  ]
  if (props.value.endsWith('\n')) {
    nodes.push(ZWSP)
  }
  if (props.showGhost) {
    const words = props.ghost.match(WORDS) ?? []
    nodes.push(
      h(
        'span',
        { key: props.batch, class: 'text-zinc-500 dark:text-zinc-400' },
        words.map((word, i) => {
          const last = i === words.length - 1
          return h(
            'span',
            {
              // The Tab hint stays on the line of the last word.
              class: cn('ai-autocomplete-word', last && 'whitespace-nowrap'),
              key: i,
              style: { animationDelay: `${Math.min(i, 12) * 28}ms` },
            },
            [
              last ? word.trimEnd() : word,
              last
                ? h(
                    'kbd',
                    { class: 'ml-1.5 inline-flex h-5 translate-y-[-1px] items-center rounded border border-zinc-200 px-1 align-middle font-sans text-[10px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400' },
                    'Tab',
                  )
                : null,
            ],
          )
        }),
      ),
    )
  }
  return nodes as unknown as VNode[]
}
Mirror.props = ['value', 'ghost', 'batch', 'showGhost']
