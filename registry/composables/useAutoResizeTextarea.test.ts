import type { UseAutoResizeTextareaReturn } from './useAutoResizeTextarea'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref, shallowRef } from 'vue'
import { useAutoResizeTextarea } from './useAutoResizeTextarea'

function setup(minHeight: number | (() => number), maxHeight?: number) {
  let api!: UseAutoResizeTextareaReturn
  const wrapper = mount(defineComponent({
    setup() {
      const textarea = shallowRef<HTMLTextAreaElement | null>(null)
      api = useAutoResizeTextarea(textarea, { minHeight, maxHeight })
      return () => h('textarea', { ref: textarea })
    },
  }))
  const textarea = wrapper.get('textarea').element as HTMLTextAreaElement
  const setScrollHeight = (value: number): void => {
    Object.defineProperty(textarea, 'scrollHeight', { configurable: true, value })
  }
  return { wrapper, textarea, api, setScrollHeight }
}

describe('useAutoResizeTextarea', () => {
  it('挂载后高度为 minHeight', async () => {
    const { textarea } = setup(52)
    await nextTick()
    expect(textarea.style.height).toBe('52px')
  })

  it('按内容高度伸缩，并夹在 minHeight 和 maxHeight 之间', () => {
    const { textarea, api, setScrollHeight } = setup(52, 200)
    setScrollHeight(120)
    api.adjustHeight()
    expect(textarea.style.height).toBe('120px')
    setScrollHeight(500)
    api.adjustHeight()
    expect(textarea.style.height).toBe('200px')
    setScrollHeight(10)
    api.adjustHeight()
    expect(textarea.style.height).toBe('52px')
  })

  it('reset 直接回到 minHeight', () => {
    const { textarea, api, setScrollHeight } = setup(52)
    setScrollHeight(300)
    api.adjustHeight()
    expect(textarea.style.height).toBe('300px')
    api.adjustHeight(true)
    expect(textarea.style.height).toBe('52px')
  })

  it('窗口 resize 时重新计算，卸载后不再响应', () => {
    const { wrapper, textarea, setScrollHeight } = setup(52)
    setScrollHeight(90)
    window.dispatchEvent(new Event('resize'))
    expect(textarea.style.height).toBe('90px')
    wrapper.unmount()
    setScrollHeight(150)
    window.dispatchEvent(new Event('resize'))
    expect(textarea.style.height).toBe('90px')
  })

  it('minHeight 是响应式值时，变化后跟着更新', async () => {
    const min = ref(40)
    const { textarea } = setup(() => min.value)
    await nextTick()
    expect(textarea.style.height).toBe('40px')
    min.value = 64
    await nextTick()
    expect(textarea.style.height).toBe('64px')
  })
})
