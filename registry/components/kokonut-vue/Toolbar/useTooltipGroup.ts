import type { ShallowRef } from 'vue'
import type { DockEdge, Hint, TipState } from './dock'
import { onBeforeUnmount, shallowRef } from 'vue'
import { TIP_DELAY, TIP_WARM, tipPosition } from './dock'

/** Shows a tooltip group: the first tooltip waits, the rest are instant. */
export function useTooltipGroup(
  dock: () => HTMLElement | null,
  edge: () => DockEdge,
  blocked: () => boolean,
): { tip: ShallowRef<TipState | null>, hint: Hint } {
  const tip = shallowRef<TipState | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined
  let open = false
  let warmUntil = 0

  function hide(): void {
    clearTimeout(timer)
    if (open)
      warmUntil = performance.now() + TIP_WARM
    open = false
    tip.value = null
  }

  function show(el: HTMLElement, label: string, shortcut?: string): void {
    if (blocked())
      return
    clearTimeout(timer)
    const reveal = (animated: boolean): void => {
      const box = dock()
      if (!box)
        return
      const pos = tipPosition(
        edge(),
        el.getBoundingClientRect(),
        box.getBoundingClientRect(),
      )
      open = true
      tip.value = { label, shortcut, ...pos, animated }
    }
    if (open || performance.now() < warmUntil)
      reveal(false)
    else
      timer = setTimeout(reveal, TIP_DELAY, true)
  }

  onBeforeUnmount(() => clearTimeout(timer))

  return { tip, hint: { show, hide } }
}
