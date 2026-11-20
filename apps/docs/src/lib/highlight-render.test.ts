import { describe, expect, it } from 'vitest'
import { escapeHtml, langOfPath, renderTokens, SYNTAX_COLORS } from './highlight-render'

describe('escapeHtml', () => {
  it('escapes markup characters only', () => {
    expect(escapeHtml(`<a href="x">&</a>`)).toBe('&lt;a href="x"&gt;&amp;&lt;/a&gt;')
  })
})

describe('renderTokens', () => {
  it('maps theme colours to classes, escapes text and joins lines', () => {
    const html = renderTokens([
      [{ content: 'import', color: SYNTAX_COLORS.k }, { content: ' x ' }],
      [{ content: '<T>', color: SYNTAX_COLORS.t }],
    ])
    expect(html).toBe('<span class="k">import</span> x \n<span class="t">&lt;T&gt;</span>')
  })

  it('leaves unknown colours and empty lines as plain text', () => {
    expect(renderTokens([[{ content: 'a', color: 'var(--kv-fg)' }], [], [{ content: 'b' }]])).toBe('a\n\nb')
  })

  it('round-trips to the original text once tags are stripped', () => {
    const lines = [[{ content: 'a & ', color: SYNTAX_COLORS.s }, { content: '<b>' }]]
    const text = renderTokens(lines).replace(/<[^>]+>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')
    expect(text).toBe('a & <b>')
  })
})

describe('langOfPath', () => {
  it('picks the language from the extension', () => {
    expect(langOfPath('components/kokonut-vue/HoldButton/HoldButton.vue')).toBe('vue')
    expect(langOfPath('composables/useThing.ts')).toBe('ts')
    expect(langOfPath('x.json')).toBe('json')
    expect(langOfPath('README')).toBeUndefined()
  })
})
