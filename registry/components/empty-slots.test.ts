// @vitest-environment node
// 规格 FR-2：上游 ReactNode 属性传 null 表示不显示，Vue 版用“插槽是否存在”判断——
// 没传插槽显示默认内容，传了空插槽就什么都不显示。这里用服务端渲染逐个确认。
import type { Component } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { describe, expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { AiCodeRun } from './kokonut-vue/AiCodeRun'
import { BackgroundPaths } from './kokonut-vue/BackgroundPaths'
import { CausticsBackground } from './kokonut-vue/CausticsBackground'
import { CommandButton } from './kokonut-vue/CommandButton'
import { DotField } from './kokonut-vue/DotField'
import { DrapeBackground } from './kokonut-vue/DrapeBackground'
import { FlowField } from './kokonut-vue/FlowField'
import { InkBackground } from './kokonut-vue/InkBackground'
import { MarkingMenu } from './kokonut-vue/MarkingMenu'
import { RainGlassBackground } from './kokonut-vue/RainGlassBackground'
import { ScrollIndex } from './kokonut-vue/ScrollIndex'
import { ShapeHero } from './kokonut-vue/ShapeHero'
import { TearButton } from './kokonut-vue/TearButton'
import { Toolbar } from './kokonut-vue/Toolbar'
import { TopoBackground } from './kokonut-vue/TopoBackground'

async function render(component: Component, slots: Record<string, () => unknown> = {}): Promise<string> {
  return renderToString(createSSRApp({ render: () => h(component, null, slots) }))
}

describe('空插槽表示不显示', () => {
  it('command-button：没传默认插槽显示 Search，传空插槽不显示文字', async () => {
    expect(await render(CommandButton)).toContain('Search')
    expect(await render(CommandButton, { default: () => [] })).not.toContain('Search')
  })

  it('dot-field：没传默认插槽显示 Leave a mark，传空插槽不显示', async () => {
    expect(await render(DotField)).toContain('Leave a mark')
    expect(await render(DotField, { default: () => [] })).not.toContain('Leave a mark')
  })

  it('background-paths：没传默认插槽显示 Calm by default，传空插槽不显示', async () => {
    expect(await render(BackgroundPaths)).toContain('Calm by default')
    expect(await render(BackgroundPaths, { default: () => [] })).not.toContain('Calm by default')
  })

  it('topo-background：没传默认插槽显示 Find your footing，传空插槽不显示', async () => {
    expect(await render(TopoBackground)).toContain('Find your footing')
    expect(await render(TopoBackground, { default: () => [] })).not.toContain('Find your footing')
  })

  it('drape-background：没传默认插槽显示 Behind the curtain，传空插槽不显示', async () => {
    expect(await render(DrapeBackground)).toContain('Behind the curtain')
    expect(await render(DrapeBackground, { default: () => [] })).not.toContain('Behind the curtain')
  })

  it('ink-background：没传默认插槽显示 Start writing，传空插槽不显示', async () => {
    expect(await render(InkBackground)).toContain('Start writing')
    expect(await render(InkBackground, { default: () => [] })).not.toContain('Start writing')
  })

  it('caustics-background：没传默认插槽显示 Book a lane，传空插槽不显示', async () => {
    expect(await render(CausticsBackground)).toContain('Book a lane')
    expect(await render(CausticsBackground, { default: () => [] })).not.toContain('Book a lane')
  })

  it('rain-glass-background：没传默认插槽显示 Find a weekend，传空插槽不显示', async () => {
    expect(await render(RainGlassBackground)).toContain('Find a weekend')
    expect(await render(RainGlassBackground, { default: () => [] })).not.toContain('Find a weekend')
  })

  it('flow-field：没有默认内容，没传插槽不渲染内容层，传了才渲染', async () => {
    expect(await render(FlowField)).not.toContain('pointer-events-auto')
    expect(await render(FlowField, { default: () => 'Hello wind' })).toContain('Hello wind')
  })

  it('shape-hero：没传插槽显示默认标题、说明和按钮，传空插槽不显示', async () => {
    const html = await render(ShapeHero)
    expect(html).toContain('Components with a little gravity')
    expect(html).toContain('Grab a shape and throw it')
    expect(html).toContain('Browse components')
    const empty = await render(ShapeHero, { title: () => [], description: () => [], actions: () => [] })
    expect(empty).not.toContain('Components with a little gravity')
    expect(empty).not.toContain('Grab a shape and throw it')
    expect(empty).not.toContain('Browse components')
    expect(empty).not.toContain('<p')
    expect(empty).not.toContain('<button')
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

  it('ai-code-run：传了 answer 属性显示回答，传空的 answer 插槽（上游 answer={null}）不显示', async () => {
    const props = { status: 'done' as const, code: 'print(1)', stdout: '1', answer: 'Hello answer' }
    const html = (slots?: Record<string, () => unknown>): Promise<string> =>
      renderToString(createSSRApp({ render: () => h(AiCodeRun, props, slots ?? {}) }))
    expect(await html()).toContain('Hello answer')
    expect(await html({ answer: () => [] })).not.toContain('Hello answer')
    expect(await html({ answer: () => ['Slot answer'] })).toContain('Slot answer')
  })
})
