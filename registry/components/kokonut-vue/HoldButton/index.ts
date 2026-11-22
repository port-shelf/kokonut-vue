import type { VariantProps } from 'class-variance-authority'
import { cva } from 'class-variance-authority'

export { default as HoldButton } from './HoldButton.vue'

export const holdButtonVariants = cva(
  [
    'group/hold relative inline-flex h-10 min-w-44 touch-none select-none items-center justify-center overflow-hidden rounded-lg px-4 font-medium text-sm',
    'border [-webkit-touch-callout:none]',
    'transition-[background-color,border-color,color] duration-150 ease-out',
    'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-current/70 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-current/50 dark:focus-visible:ring-offset-zinc-950',
    'disabled:pointer-events-none disabled:opacity-50',
  ],
  {
    variants: {
      variant: {
        red: [
          'border-red-200 bg-red-50 text-red-700 hover:bg-red-100/70',
          'dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-300 dark:hover:bg-red-500/15',
          'data-complete:border-red-600 data-complete:bg-red-600 data-complete:text-white',
          'dark:data-complete:border-red-500 dark:data-complete:bg-red-500 dark:data-complete:text-white',
        ],
        green: [
          'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/70',
          'dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/15',
          'data-complete:border-emerald-600 data-complete:bg-emerald-600 data-complete:text-white',
          'dark:data-complete:border-emerald-500 dark:data-complete:bg-emerald-500 dark:data-complete:text-white',
        ],
        blue: [
          'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100/70',
          'dark:border-blue-500/25 dark:bg-blue-500/10 dark:text-blue-300 dark:hover:bg-blue-500/15',
          'data-complete:border-blue-600 data-complete:bg-blue-600 data-complete:text-white',
          'dark:data-complete:border-blue-500 dark:data-complete:bg-blue-500 dark:data-complete:text-white',
        ],
        orange: [
          'border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100/70',
          'dark:border-orange-500/25 dark:bg-orange-500/10 dark:text-orange-300 dark:hover:bg-orange-500/15',
          'data-complete:border-orange-600 data-complete:bg-orange-600 data-complete:text-white',
          'dark:data-complete:border-orange-500 dark:data-complete:bg-orange-500 dark:data-complete:text-white',
        ],
        grey: [
          'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100/70',
          'dark:border-white/10 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/8',
          'data-complete:border-zinc-900 data-complete:bg-zinc-900 data-complete:text-white',
          'dark:data-complete:border-zinc-100 dark:data-complete:bg-zinc-100 dark:data-complete:text-zinc-900',
        ],
      },
    },
    defaultVariants: {
      variant: 'red',
    },
  },
)

export type HoldButtonVariants = VariantProps<typeof holdButtonVariants>
export type HoldButtonVariant = NonNullable<HoldButtonVariants['variant']>
