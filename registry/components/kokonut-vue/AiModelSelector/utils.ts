import type { ModelOption } from '.'

export const EASE_OUT = [0.23, 1, 0.32, 1] as [number, number, number, number]

export function effortIndex(model: ModelOption, effort: string): number {
  return Math.max(
    0,
    model.efforts.findIndex(level => level.id === effort),
  )
}

/**
 * The effort to keep when switching models: the same level if the new model
 * has it, otherwise the one at the same relative height on its track.
 */
export function carryEffort(from: ModelOption, to: ModelOption, effort: string): string {
  if (to.efforts.some(level => level.id === effort)) {
    return effort
  }
  const share
    = from.efforts.length > 1
      ? effortIndex(from, effort) / (from.efforts.length - 1)
      : 0
  const index = Math.round(share * (to.efforts.length - 1))
  return to.efforts[index]?.id ?? to.defaultEffort ?? to.efforts[0].id
}
