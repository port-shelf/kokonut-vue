import type { Ref } from 'vue'
import { onBeforeUnmount, onMounted, readonly, ref } from 'vue'

const MOBILE_BREAKPOINT = 768

/** 视口宽度小于 768px 时为 true。挂载前（包括 SSR）是 false。 */
export function useIsMobile(): Readonly<Ref<boolean>> {
  const isMobile = ref(false)
  let mql: MediaQueryList | undefined

  function onChange(): void {
    isMobile.value = window.innerWidth < MOBILE_BREAKPOINT
  }

  onMounted(() => {
    mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
    mql.addEventListener('change', onChange)
    onChange()
  })
  onBeforeUnmount(() => mql?.removeEventListener('change', onChange))

  return readonly(isMobile)
}
