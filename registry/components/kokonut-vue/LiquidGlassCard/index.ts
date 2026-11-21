import type { VariantProps } from 'class-variance-authority'
import { cva } from 'class-variance-authority'

export { default as LiquidButton } from './LiquidButton.vue'
export type { LiquidButtonProps } from './LiquidButton.vue'
export { default as LiquidGlassCard } from './LiquidGlassCard.vue'
export type { LiquidGlassCardProps } from './LiquidGlassCard.vue'
export { default as NotificationCenter, default as NowPlaying } from './NowPlaying.vue'
export type { NowPlayingProps } from './NowPlaying.vue'

export interface NowPlayingTrack {
  title: string
  artist: string
  /** Length in seconds. */
  duration: number
  /** Which built-in label design is printed on the disc (0, 1 or 2). */
  artwork?: number
}

// Press feedback is colour only: no hover or press scale.
export const liquidButtonVariants = cva(
  'relative transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
  {
    variants: {
      liquidVariant: {
        default: '',
        none: '',
      },
    },
    defaultVariants: {
      liquidVariant: 'default',
    },
  },
)

export const liquidGlassCardVariants = cva('relative overflow-hidden', {
  variants: {
    glassSize: {
      sm: 'p-4',
      default: 'p-6',
      lg: 'p-8',
    },
  },
  defaultVariants: {
    glassSize: 'default',
  },
})

export type LiquidButtonVariants = VariantProps<typeof liquidButtonVariants>
export type LiquidButtonVariant = NonNullable<LiquidButtonVariants['liquidVariant']>
export type LiquidGlassCardVariants = VariantProps<typeof liquidGlassCardVariants>
export type LiquidGlassCardSize = NonNullable<LiquidGlassCardVariants['glassSize']>
