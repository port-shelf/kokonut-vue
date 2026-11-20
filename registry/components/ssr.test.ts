// @vitest-environment node
// FR-2：每个组件都能在服务端渲染（文档站预渲染、Nuxt 用户都依赖这一点），渲染时不碰 window / document。
import type { Component } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { describe, expect, it } from 'vitest'
import { createSSRApp } from 'vue'

const modules = import.meta.glob<Record<string, unknown>>('./kokonut-vue/*/index.ts', { eager: true })

/** index.ts 导出的 Vue 组件（对象且有 setup 或 render）。 */
function componentsOf(mod: Record<string, unknown>): Array<[string, Component]> {
  return Object.entries(mod).filter(([, value]) => typeof value === 'object' && value !== null && ('setup' in value || 'render' in value || '__name' in value)) as Array<[string, Component]>
}

describe('服务端渲染', () => {
  it('node 环境里没有 window 和 document', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
  })

  const entries = Object.entries(modules).flatMap(([path, mod]: [string, Record<string, unknown>]) => componentsOf(mod).map(([name, component]) => [`${path.split('/')[2]}/${name}`, component] as const))
  it.each(entries)('%s 用默认属性渲染不报错', async (_, component) => {
    const html = await renderToString(createSSRApp(component))
    expect(html.length).toBeGreaterThan(0)
  })
})
