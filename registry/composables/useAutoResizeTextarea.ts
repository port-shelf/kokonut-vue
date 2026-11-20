import type { MaybeRefOrGetter } from 'vue'
import { onBeforeUnmount, onMounted, toValue, watch } from 'vue'

export interface UseAutoResizeTextareaOptions {
  minHeight: MaybeRefOrGetter<number>
  maxHeight?: MaybeRefOrGetter<number | undefined>
}

export interface UseAutoResizeTextareaReturn {
  /** 按内容重新计算高度；`reset` 为 true 时直接回到 minHeight。 */
  adjustHeight: (reset?: boolean) => void
}

/**
 * 让 textarea 随内容在 minHeight 和 maxHeight 之间伸缩。
 *
 * 和上游的 React hook 不同，这里不返回 ref，而是接收目标元素：
 * `ref="xxx"` 绑定的变量会被 vue-tsc 的 noUnusedLocals 当成未使用，所以组件里用 useTemplateRef。
 *
 * ```ts
 * const textarea = useTemplateRef<HTMLTextAreaElement>('textarea')
 * const { adjustHeight } = useAutoResizeTextarea(textarea, { minHeight: 52, maxHeight: 200 })
 * ```
 */
export function useAutoResizeTextarea(
  target: MaybeRefOrGetter<HTMLTextAreaElement | null | undefined>,
  options: UseAutoResizeTextareaOptions,
): UseAutoResizeTextareaReturn {
  function adjustHeight(reset?: boolean): void {
    const textarea = toValue(target)
    if (!textarea)
      return

    const minHeight = toValue(options.minHeight)
    if (reset) {
      textarea.style.height = `${minHeight}px`
      return
    }

    // 先缩到最小高度，scrollHeight 才能反映内容的真实高度。
    textarea.style.height = `${minHeight}px`
    const maxHeight = toValue(options.maxHeight) ?? Number.POSITIVE_INFINITY
    const newHeight = Math.max(minHeight, Math.min(textarea.scrollHeight, maxHeight))
    textarea.style.height = `${newHeight}px`
  }

  // 元素挂上（含 v-if 后来出现）或 minHeight 变化时，设置初始高度。
  watch(
    () => [toValue(target), toValue(options.minHeight)] as const,
    ([textarea, minHeight]) => {
      if (textarea)
        textarea.style.height = `${minHeight}px`
    },
    { immediate: true, flush: 'post' },
  )

  const handleResize = (): void => adjustHeight()
  onMounted(() => window.addEventListener('resize', handleResize))
  onBeforeUnmount(() => window.removeEventListener('resize', handleResize))

  return { adjustHeight }
}
