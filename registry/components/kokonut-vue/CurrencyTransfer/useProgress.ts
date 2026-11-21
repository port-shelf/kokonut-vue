import type { Ref } from 'vue'
import type { TransferStatus } from '.'
import { computed, onMounted, ref, watch } from 'vue'
import { FIRST_DONE, STEP_MS, WAIT_AT } from './defaults'

/**
 * Steps done so far. Runs a step at a time while processing and waits on
 * the last one; a fresh "processing" (a retry) starts over.
 */
export function useProgress(status: Ref<TransferStatus>): Ref<number> {
  const progress = ref(FIRST_DONE)
  // Derived from the status before the new value is drawn.
  watch(status, (next) => {
    if (next === 'processing')
      progress.value = FIRST_DONE
  })
  onMounted(() => {
    watch([status, progress], ([current, count], _old, onCleanup) => {
      if (current !== 'processing' || count >= WAIT_AT)
        return
      const timer = setTimeout(() => {
        progress.value += 1
      }, STEP_MS)
      onCleanup(() => clearTimeout(timer))
    }, { immediate: true })
  })
  return computed(() => (status.value === 'completed' ? 4 : progress.value))
}
