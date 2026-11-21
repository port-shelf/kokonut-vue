export interface TeamMember {
  id: string
  name: string
  /** Optional photo. Without it the avatar shows the member's initials. */
  avatarUrl?: string
}

export interface Seat extends TeamMember {
  isOpen: boolean
}

/** Horizontal pixels of drag per step when scrubbing the number. */
export const SCRUB_STEP_PX = 24
/** Furthest the number stretches past a bound, however far you pull. */
export const RUBBER_BAND_PX = 14
/** Avatars shown before the stack collapses into a "+N" chip. */
export const VISIBLE_AVATARS = 5
export const AVATAR_OVERLAP = 8
export const ROLL_DISTANCE = 10
export const SHAKE_DURATION_MS = 280
export const EASE_OUT = [0.23, 1, 0.32, 1] as const
export const SNAP_BACK = { type: 'spring', stiffness: 600, damping: 32 } as const

export const DEFAULT_MEMBERS: TeamMember[] = [
  { id: 'member-1', name: 'Alex Rivera' },
  { id: 'member-2', name: 'Blair Kim' },
  { id: 'member-3', name: 'Casey Lin' },
  { id: 'member-4', name: 'Devon Marsh' },
]

export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join('')
}

/** Stable hue per name, so the same person always gets the same tint. */
export function getHue(name: string): number {
  let hash = 0
  for (const char of name)
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 3_600_000
  return hash % 360
}

export const animations = {
  avatar: {
    visible: {
      opacity: 1,
      scale: 1,
      transition: { type: 'spring', stiffness: 380, damping: 28, mass: 0.6 },
    },
    hidden: {
      opacity: 0,
      scale: 0.85,
      transition: { duration: 0.16, ease: EASE_OUT },
    },
  },
  vibration: {
    idle: { x: 0 },
    shake: {
      x: [-3, 3, -2, 2, 0] as number[],
      transition: { duration: SHAKE_DURATION_MS / 1000, ease: EASE_OUT },
    },
  },
  // `custom` is the signed offset of the latest change. AnimatePresence hands
  // the current value to leaving digits too, so they always exit opposite to
  // the ones coming in.
  roll: {
    enter: (offset: number) => ({ opacity: 0, y: offset }),
    center: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.2, ease: EASE_OUT },
    },
    exit: (offset: number) => ({
      opacity: 0,
      y: -offset,
      transition: { duration: 0.12, ease: EASE_OUT },
    }),
  },
} as const

export const STEPPER_BUTTON_CLASS
  = 'flex size-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200/80 bg-white text-zinc-500 transition-[color,background-color,border-color,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-zinc-400/40 focus-visible:ring-offset-2 active:bg-zinc-100 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-disabled:hover:border-zinc-200/80 aria-disabled:hover:bg-white aria-disabled:hover:text-zinc-500 dark:border-white/8 dark:bg-zinc-900 dark:text-zinc-400 dark:active:bg-zinc-800 dark:focus-visible:ring-zinc-500/40 dark:focus-visible:ring-offset-zinc-900 dark:hover:border-white/16 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100 dark:aria-disabled:hover:border-white/8 dark:aria-disabled:hover:bg-zinc-900 dark:aria-disabled:hover:text-zinc-400'
