import { describe, expect, it } from 'vitest'
import { cn } from './utils'

describe('cn', () => {
  it('拼接条件类名', () => {
    expect(cn('a', false && 'b', { c: true, d: false }, ['e'])).toBe('a c e')
  })

  it('后面的 Tailwind 类覆盖前面冲突的类', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4')
    expect(cn('text-red-500', undefined, 'text-blue-500')).toBe('text-blue-500')
  })
})
