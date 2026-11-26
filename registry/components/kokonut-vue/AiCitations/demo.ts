import type { AnswerPart, CitationSource } from '.'

export const DEMO_SOURCES: CitationSource[] = [
  {
    id: 'emil',
    title: 'Great animations',
    url: 'https://emilkowal.ski/ui/great-animations',
    site: 'emilkowal.ski',
    snippet:
      'UI motion should be fast, mostly under 300ms, with an ease-out curve so movement starts right away. Popovers scale from their trigger.',
  },
  {
    id: 'webdev',
    title: 'Animations and performance',
    url: 'https://web.dev/articles/animations-and-performance',
    site: 'web.dev',
    snippet:
      'Stick to transform and opacity where you can. Changing them skips layout and paint, so the compositor can run the animation.',
  },
  {
    id: 'mdn-perf',
    title: 'CSS and JavaScript animation performance',
    url: 'https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/CSS_JavaScript_animation_performance',
    site: 'MDN',
    snippet:
      'Properties that trigger layout are expensive to animate. Transforms and opacity can be handed to the GPU.',
  },
  {
    id: 'mdn-reduce',
    title: 'prefers-reduced-motion',
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion',
    site: 'MDN',
    snippet:
      'Detects whether the user asked the system to minimize non-essential motion.',
  },
]

export const DEMO_PARTS: AnswerPart[] = [
  { text: 'Keep the dropdown quick. ' },
  {
    text: 'Most UI motion should finish in under 300ms, and an ease-out curve feels faster than ease-in at the same duration.',
    cite: ['emil'],
  },
  { text: ' ' },
  {
    text: 'Animate only transform and opacity, which the browser can run without layout or paint.',
    cite: ['webdev', 'mdn-perf'],
  },
  { text: ' ' },
  {
    text: 'When someone asks for reduced motion, swap the movement for a plain fade.',
    cite: ['mdn-reduce'],
  },
  { text: ' Finally, ' },
  {
    text: 'scale the menu from its trigger rather than its center',
    cite: ['emil'],
  },
  { text: ', so it feels attached to the button that opened it.' },
]
