import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { highlight } from './highlight'

function plain(html: string): string {
  return html.replace(/<[^>]+>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')
}

describe('highlight', () => {
  it('colours the snippets the docs show', async () => {
    expect(await highlight('{\n  "a": "b"\n}', 'json')).toContain('class="s"')
    expect(await highlight('pnpm add motion-v', 'bash')).toContain('<span class="b">pnpm</span>')
    const vue = await highlight('<script setup lang="ts">\nimport { a } from \'b\'\n</script>\n\n<template>\n  <A />\n</template>', 'vue')
    expect(vue).toContain('<span class="k">import</span>')
    expect(vue).toContain('class="t"')
    expect(vue).toContain('class="a"')
  })

  it('keeps every ported component source intact (JS regex engine handles the grammars)', async () => {
    const root = join(import.meta.dirname, '../../../../registry/components/kokonut-vue')
    for (const dir of readdirSync(root)) {
      for (const file of readdirSync(join(root, dir)).filter(f => /\.(?:vue|ts)$/.test(f) && !f.endsWith('.test.ts'))) {
        const code = readFileSync(join(root, dir, file), 'utf8')
        expect(plain(await highlight(code, file.endsWith('.vue') ? 'vue' : 'ts')), file).toBe(code)
      }
    }
  }, 60_000)
})
