import type { Ref } from 'vue'
import { onBeforeUnmount, onMounted, ref } from 'vue'

/**
 * Width of what an element holds, so its wrapper can animate to it rather
 * than snap when a label changes.
 */
export function useContentWidth(target: () => HTMLElement | null | undefined): Ref<number | 'auto'> {
  const width = ref<number | 'auto'>('auto')
  let observer: ResizeObserver | null = null
  onMounted(() => {
    const node = target()
    if (!node)
      return
    observer = new ResizeObserver(([entry]) => {
      width.value = entry.borderBoxSize[0].inlineSize
    })
    observer.observe(node)
  })
  onBeforeUnmount(() => observer?.disconnect())
  return width
}
