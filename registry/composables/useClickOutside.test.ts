import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, shallowRef } from 'vue'
import { useClickOutside } from './useClickOutside'

function setup() {
  const handler = vi.fn()
  const wrapper = mount(defineComponent({
    setup() {
      const target = shallowRef<HTMLElement | null>(null)
      useClickOutside(target, handler)
      return () => h('div', [
        h('div', { 'ref': target, 'data-test': 'inside' }, [h('span', { 'data-test': 'child' })]),
        h('div', { 'data-test': 'outside' }),
      ])
    },
  }), { attachTo: document.body })
  return { wrapper, handler }
}

describe('useClickOutside', () => {
  it('在目标外按下鼠标时调用 handler', async () => {
    const { wrapper, handler } = setup()
    await wrapper.get('[data-test="outside"]').trigger('mousedown')
    expect(handler).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('在目标或其子元素内按下鼠标时不调用', async () => {
    const { wrapper, handler } = setup()
    await wrapper.get('[data-test="inside"]').trigger('mousedown')
    await wrapper.get('[data-test="child"]').trigger('mousedown')
    expect(handler).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('卸载后移除监听', () => {
    const { wrapper, handler } = setup()
    wrapper.unmount()
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    expect(handler).not.toHaveBeenCalled()
  })
})
