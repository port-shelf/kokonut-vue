// @vitest-environment node
// 规格 FR-2：上游 ReactNode 属性传 null 表示不显示，Vue 版用“插槽是否存在”判断——
// 没传插槽显示默认内容，传了空插槽就什么都不显示。这里用服务端渲染逐个确认。
import type { Component } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { describe, expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { CommandButton } from './kokonut-vue/CommandButton'
import { MarkingMenu } from './kokonut-vue/MarkingMenu'
import { ScrollIndex } from './kokonut-vue/ScrollIndex'
import { TearButton } from './kokonut-vue/TearButton'
import { Toolbar } from './kokonut-vue/Toolbar'

async function render(component: Component, slots: Record<string, () => unknown> = {}): Promise<string> {
  return renderToString(createSSRApp({ render: () => h(component, null, slots) }))
}

describe('空插槽表示不显示', () => {
  it('command-button：没传默认插槽显示 Search，传空插槽不显示文字', async () => {
    expect(await render(CommandButton)).toContain('Search')
    expect(await render(CommandButton, { default: () => [] })).not.toContain('Search')
  })

  it('tear-button：没传 icon 插槽显示默认图标，传空插槽不显示图标', async () => {
    const withDefault = await render(TearButton)
    const empty = await render(TearButton, { icon: () => [] })
    const svgs = (html: string): number => html.split('<svg').length - 1
    expect(svgs(withDefault)).toBeGreaterThan(svgs(empty))
  })

  it('toolbar：没传默认插槽画点阵画布，传空插槽不画', async () => {
    expect(await render(Toolbar)).toContain('<pattern')
    expect(await render(Toolbar, { default: () => [] })).not.toContain('<pattern')
  })

  it('marking-menu：没传默认插槽显示演示页，传空插槽不显示', async () => {
    expect(await render(MarkingMenu)).toContain('Press and hold anywhere')
    expect(await render(MarkingMenu, { default: () => [] })).not.toContain('Press and hold anywhere')
  })

  it('scroll-index：没传默认插槽显示示例文章，传空插槽不显示', async () => {
    expect(await render(ScrollIndex)).toContain('Building a component library')
    expect(await render(ScrollIndex, { default: () => [] })).not.toContain('Building a component library')
  })
})
