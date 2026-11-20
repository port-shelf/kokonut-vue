// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { parseFrontmatter } from './extract-content'

describe('parseFrontmatter', () => {
  it('读出 title、description、icon，以及两种写法的 keywords', () => {
    const quoted = parseFrontmatter('---\ntitle: Hold Button\ndescription: "Press: and hold."\nkeywords: ["long press", "confirm"]\nicon: Fingerprint\n---\n\nbody')
    expect(quoted).toEqual({ title: 'Hold Button', description: 'Press: and hold.', keywords: ['long press', 'confirm'], icon: 'Fingerprint' })
    const bare = parseFrontmatter('---\ntitle: Cart Button\ndescription: Add to cart.\nkeywords: [cart, add to cart]\n---')
    expect(bare.keywords).toEqual(['cart', 'add to cart'])
    expect(bare.icon).toBeUndefined()
  })

  it('缺 title 或 description 时报错', () => {
    expect(() => parseFrontmatter('---\ntitle: X\n---', 'x.mdx')).toThrow('x.mdx: 缺少 title 或 description')
    expect(() => parseFrontmatter('no frontmatter', 'y.mdx')).toThrow('y.mdx: 没有 frontmatter')
  })
})
