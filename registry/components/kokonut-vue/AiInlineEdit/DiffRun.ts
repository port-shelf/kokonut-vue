/**
 * One run of the word-level diff: kept words, struck words or added words.
 * Ported from the DiffRun helper in Kokonut UI's ai-inline-edit (https://kokonutui.com/docs/ai/ai-inline-edit, MIT).
 * A render function, so the text nodes land exactly where the JSX puts them.
 */
import type { PropType, VNodeChild } from 'vue'
import type { InlineEditPhase } from '.'
import type { Indexed } from './utils'
import { motion } from 'motion-v'
import { defineComponent, h } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { EASE_OUT, join } from './utils'

/** Drops the pieces that render nothing, so no empty text or comment nodes appear. */
function compact(children: (VNodeChild | false)[]): VNodeChild[] {
  return children.filter(child => child !== false && child !== '' && child !== null) as VNodeChild[]
}

function caretNode(): VNodeChild {
  return h('span', {
    'aria-hidden': 'true',
    'class': 'ml-px inline-block h-[1.05em] w-[2px] translate-y-[3px] rounded-full bg-zinc-900 dark:bg-zinc-100',
  })
}

export const DiffRun = defineComponent({
  name: 'DiffRun',
  props: {
    run: { type: Array as PropType<Indexed[]>, required: true },
    head: { type: Number, required: true },
    phase: { type: String as PropType<InlineEditPhase>, required: true },
  },
  setup(props) {
    return () => {
      const { run, head, phase } = props
      const streaming = phase === 'streaming'
      const settling = phase === 'settling'
      const discarding = phase === 'discarding'
      const done = run.filter(r => !streaming || r.index < head)
      const pending = run.filter(r => streaming && r.index >= head)
      const caret = streaming && done.some(r => r.index === head - 1) ? caretNode() : null
      const kind = run[0].op.kind
      const gap = run.at(-1)?.op.gap ?? ''

      if (kind === 'same') {
        return h('span', compact([run[0].op.word, caret, gap]))
      }
      if (kind === 'del') {
        return h(
          'span',
          { class: cn('transition-opacity duration-150', settling && 'opacity-0') },
          compact([
            done.length > 0 && h(
              'del',
              {
                class: cn(
                  'transition-[color,text-decoration-color] duration-150',
                  discarding
                    ? 'text-inherit no-underline decoration-transparent'
                    : 'text-zinc-500 decoration-red-500/60 dark:text-zinc-400 dark:decoration-red-400/60',
                ),
              },
              join(done),
            ),
            caret,
            done.length > 0 && pending.length > 0 && ' ',
            join(pending),
            gap,
          ]),
        )
      }
      if (done.length === 0) {
        return null
      }
      return h('span', compact([
        h(
          'ins',
          {
            class: cn(
              'rounded-[3px] no-underline transition-[background-color,color,opacity] duration-300 [box-decoration-break:clone]',
              discarding && 'opacity-0 duration-150',
              settling
                ? 'bg-transparent'
                : 'bg-emerald-500/[0.14] text-emerald-950 dark:bg-emerald-400/[0.16] dark:text-emerald-100',
            ),
          },
          done.map((r, k) =>
            h(
              motion.span,
              {
                key: r.op.key,
                animate: { opacity: 1, filter: 'blur(0px)' },
                initial: { opacity: 0, filter: 'blur(3px)' },
                transition: { duration: 0.24, ease: EASE_OUT },
              },
              () => compact([r.op.word, k < done.length - 1 ? r.op.gap : '']),
            )),
        ),
        caret,
        gap,
      ]))
    }
  },
})
