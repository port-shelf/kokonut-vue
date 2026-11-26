/**
 * One paragraph of the document, with the selection or the flash drawn into it.
 * Ported from the renderParagraph and renderRegion helpers in Kokonut UI's ai-inline-edit (https://kokonutui.com/docs/ai/ai-inline-edit, MIT).
 * A render function, so the paragraph's text splits into the same text nodes as the JSX.
 */
import type { PropType, VNode } from 'vue'
import type { InlineEditOp, InlineEditPhase, InlineEditSpan } from '.'
import { defineComponent, h } from 'vue'
import { cn } from '@/registry/kokonut-vue/lib/utils'
import { DiffRun } from './DiffRun'
import { runs } from './utils'

export const Paragraph = defineComponent({
  name: 'InlineEditParagraph',
  props: {
    text: { type: String, required: true },
    p: { type: Number, required: true },
    span: { type: Object as PropType<InlineEditSpan | null>, default: null },
    flash: { type: Object as PropType<InlineEditSpan | null>, default: null },
    flashOn: { type: Boolean, default: false },
    editing: { type: Boolean, default: false },
    phase: { type: String as PropType<InlineEditPhase>, required: true },
    ops: { type: Array as PropType<InlineEditOp[]>, required: true },
    head: { type: Number, required: true },
    /** Receives the span that wraps the selection, to measure where the bar goes. */
    setRegion: { type: Function as PropType<(node: unknown) => void>, required: true },
  },
  setup(props) {
    function renderRegion(selected: string): VNode | VNode[] {
      if (!props.editing || props.phase === 'thinking') {
        return h(
          'mark',
          { class: 'rounded-[3px] bg-sky-500/[0.16] text-inherit [box-decoration-break:clone] dark:bg-sky-400/20' },
          selected,
        )
      }
      return runs(props.ops).map(run =>
        h(DiffRun, { key: run[0].op.key, head: props.head, phase: props.phase, run }),
      )
    }

    function content(): string | (string | VNode)[] {
      const { text, p, span, flash } = props
      if (span?.p === p) {
        return [
          text.slice(0, span.start),
          h('span', { key: 'region', ref: props.setRegion }, renderRegion(text.slice(span.start, span.end))),
          text.slice(span.end),
        ].filter(child => child !== '')
      }
      if (flash?.p === p) {
        return [
          text.slice(0, flash.start),
          h(
            'span',
            {
              key: 'flash',
              class: cn(
                'rounded-[3px] transition-colors duration-1000 [box-decoration-break:clone]',
                props.flashOn
                  ? 'bg-emerald-500/[0.14] dark:bg-emerald-400/[0.16]'
                  : 'bg-transparent',
              ),
            },
            text.slice(flash.start, flash.end),
          ),
          text.slice(flash.end),
        ].filter(child => child !== '')
      }
      return text
    }

    return () => h(
      'p',
      {
        'class': 'mb-3 cursor-text text-[15px] text-zinc-700 leading-7 selection:bg-sky-500/[0.16] last:mb-0 dark:text-zinc-300 dark:selection:bg-sky-400/20',
        'data-para': props.p,
      },
      content(),
    )
  },
})
