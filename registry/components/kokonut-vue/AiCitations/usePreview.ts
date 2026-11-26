import type { Ref } from 'vue'
import { onBeforeUnmount, ref } from 'vue'
import { CLOSE_DELAY_MS, OPEN_DELAY_MS, WARM_MS } from './utils'

export interface Preview {
  /** Index of the cited part the chip belongs to. */
  part: number
  x: number
  y: number
  /** Opens under the chip when there is no room above it on screen. */
  below: boolean
}

export interface PreviewControls {
  preview: Ref<Preview | null>
  warm: Ref<boolean>
  show: (next: Preview, immediate?: boolean) => void
  hide: (immediate?: boolean) => void
}

/**
 * Opens a preview after a short hover, and lets it glide from chip to chip
 * without re-entering while the user moves along a sentence.
 */
export function usePreview(): PreviewControls {
  const preview = ref<Preview | null>(null)
  const warm = ref(false)
  let openTimer: ReturnType<typeof setTimeout> | null = null
  let closeTimer: ReturnType<typeof setTimeout> | null = null
  let lastClosed = 0

  function clear(): void {
    if (openTimer) {
      clearTimeout(openTimer)
    }
    if (closeTimer) {
      clearTimeout(closeTimer)
    }
  }

  function show(next: Preview, immediate = false): void {
    clear()
    const isWarm = preview.value !== null || Date.now() - lastClosed < WARM_MS
    if (immediate || isWarm) {
      warm.value = preview.value !== null
      preview.value = next
      return
    }
    openTimer = setTimeout(() => {
      warm.value = false
      preview.value = next
    }, OPEN_DELAY_MS)
  }

  function hide(immediate = false): void {
    clear()
    function close(): void {
      lastClosed = Date.now()
      preview.value = null
    }
    if (immediate) {
      close()
      return
    }
    closeTimer = setTimeout(close, CLOSE_DELAY_MS)
  }

  onBeforeUnmount(clear)

  return { preview, warm, show, hide }
}
