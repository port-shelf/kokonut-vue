import type { Ref } from 'vue'
import { getCurrentScope, onScopeDispose, ref } from 'vue'

export interface UseCopyToClipboardOptions {
  /** isCopied 保持为 true 的毫秒数。 */
  timeout?: number
  onCopy?: () => void
}

export interface UseCopyToClipboardReturn {
  isCopied: Ref<boolean>
  copyToClipboard: (value: string) => void
}

export function useCopyToClipboard(options: UseCopyToClipboardOptions = {}): UseCopyToClipboardReturn {
  const { timeout = 2000, onCopy } = options
  const isCopied = ref(false)
  const timers = new Set<ReturnType<typeof setTimeout>>()

  function copyToClipboard(value: string): void {
    if (typeof window === 'undefined' || !navigator.clipboard?.writeText)
      return
    if (!value)
      return

    navigator.clipboard.writeText(value).then(() => {
      isCopied.value = true
      onCopy?.()
      const timer = setTimeout(() => {
        timers.delete(timer)
        isCopied.value = false
      }, timeout)
      timers.add(timer)
    }, console.error)
  }

  // 组件卸载后不再留着计时器。
  if (getCurrentScope()) {
    onScopeDispose(() => {
      timers.forEach(clearTimeout)
      timers.clear()
    })
  }

  return { isCopied, copyToClipboard }
}
