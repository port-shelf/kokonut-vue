import type { MotionValue } from 'motion-v'
import type { Ref } from 'vue'
import type { Phase } from './utils'
import { animate, useMotionValue } from 'motion-v'
import { onMounted, ref, watch } from 'vue'

/** Uploads, then reads a page at a time, for the demo. */
export function usePlayback(
  pages: () => number,
  uploadMs: () => number,
  pageMs: () => number,
  active: () => boolean,
): { phase: Ref<Phase>, read: Ref<number>, uploaded: MotionValue<number>, seconds: () => number } {
  const phase = ref<Phase>('uploading')
  const uploaded = useMotionValue(0)
  /** Pages read so far; the one being read is at this index. */
  const read = ref(0)
  // The effects start once mounted, like useEffect after the first render.
  const mounted = ref(false)
  onMounted(() => {
    mounted.value = true
  })

  // Uploads on a motion value, so the ring and byte count move every frame
  // without re-rendering the chat.
  watch([phase, uploadMs, active, mounted], (_value, _old, onCleanup) => {
    if (phase.value !== 'uploading' || !active() || !mounted.value) {
      return
    }
    const controls = animate(uploaded, 1, {
      duration: uploadMs() / 1000,
      ease: [0.33, 1, 0.68, 1],
      onComplete: () => {
        phase.value = 'reading'
      },
    })
    onCleanup(() => controls.stop())
  }, { flush: 'post', immediate: true })

  // Reads one page at a time.
  watch([phase, read, pages, pageMs, active, mounted], (_value, _old, onCleanup) => {
    if (phase.value !== 'reading' || !active() || !mounted.value) {
      return
    }
    if (read.value >= pages()) {
      const t = setTimeout(() => {
        phase.value = 'done'
      }, 300)
      onCleanup(() => clearTimeout(t))
      return
    }
    const t = setTimeout(() => {
      read.value += 1
    }, pageMs())
    onCleanup(() => clearTimeout(t))
  }, { flush: 'post', immediate: true })

  return { phase, read, uploaded, seconds: () => (pages() * pageMs()) / 1000 }
}

/** Eases the upload ring to the share your upload reports. */
export function useUploadValue(target: () => number | undefined): MotionValue<number> {
  const value = useMotionValue(target() ?? 0)
  watch(target, (to, _old, onCleanup) => {
    if (to === undefined) {
      return
    }
    const controls = animate(value, to, { duration: 0.3, ease: 'easeOut' })
    onCleanup(() => controls.stop())
  }, { flush: 'post', immediate: true })
  return value
}
