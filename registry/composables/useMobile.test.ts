import type { Ref } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { useIsMobile } from './useMobile'

function setWidth(width: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width })
}

function setup() {
  let isMobile!: Readonly<Ref<boolean>>
  const wrapper = mount(defineComponent({
    setup() {
      isMobile = useIsMobile()
      return () => h('div')
    },
  }))
  return { wrapper, isMobile }
}

describe('useIsMobile', () => {
  const originalWidth = window.innerWidth
  afterEach(() => {
    setWidth(originalWidth)
    vi.restoreAllMocks()
  })

  it('挂载时按 768px 断点判断', () => {
    setWidth(767)
    expect(setup().isMobile.value).toBe(true)
    setWidth(768)
    expect(setup().isMobile.value).toBe(false)
  })

  it('媒体查询变化时更新，卸载后移除监听', () => {
    const listeners = new Set<() => void>()
    const mql = {
      addEventListener: vi.fn((_: string, cb: () => void) => listeners.add(cb)),
      removeEventListener: vi.fn((_: string, cb: () => void) => listeners.delete(cb)),
    }
    vi.spyOn(window, 'matchMedia').mockReturnValue(mql as unknown as MediaQueryList)

    setWidth(1280)
    const { wrapper, isMobile } = setup()
    expect(window.matchMedia).toHaveBeenCalledWith('(max-width: 767px)')
    expect(isMobile.value).toBe(false)

    setWidth(375)
    listeners.forEach(cb => cb())
    expect(isMobile.value).toBe(true)

    wrapper.unmount()
    expect(listeners.size).toBe(0)
  })
})
