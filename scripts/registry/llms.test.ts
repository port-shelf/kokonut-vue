import { describe, expect, it } from 'vitest'
import { renderLlmsTxt } from './llms'

describe('renderLlmsTxt', () => {
  it('按类型分组列出条目和安装地址，空分组不输出', () => {
    const text = renderLlmsTxt({
      items: [
        { name: 'use-mobile', type: 'registry:composable', description: 'Mobile breakpoint.' },
        { name: 'utils', type: 'registry:lib', title: 'cn', description: 'Class merging.' },
      ],
    })
    expect(text).toContain('## Composables\n\n- [use-mobile](https://kokonut-vue.github.io/kokonut-vue/r/use-mobile.json): Mobile breakpoint.')
    expect(text).toContain('- [cn](https://kokonut-vue.github.io/kokonut-vue/r/utils.json): Class merging.')
    expect(text).not.toContain('## Components')
    expect(text).toContain('npx shadcn-vue@latest add @kokonut-vue/<name>')
  })
})
