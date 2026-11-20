import type { MaybeRefOrGetter } from 'vue'
import { onBeforeUnmount, onMounted, toValue } from 'vue'

/** 在 target 之外按下鼠标时调用 handler。 */
export function useClickOutside(
  target: MaybeRefOrGetter<HTMLElement | null | undefined>,
  handler: () => void,
): void {
  function handleClickOutside(event: MouseEvent): void {
    const el = toValue(target)
    if (el && !el.contains(event.target as Node))
      handler()
  }

  onMounted(() => document.addEventListener('mousedown', handleClickOutside))
  onBeforeUnmount(() => document.removeEventListener('mousedown', handleClickOutside))
}
