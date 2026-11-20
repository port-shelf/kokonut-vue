// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { classifyImport, extractImports } from './imports'

describe('extractImports', () => {
  it('取出 .ts 里的 import、export from、动态 import 和 import type', () => {
    const source = `
      import { a } from 'pkg-a'
      import type { B } from '@scope/pkg-b/sub'
      export { c } from './c'
      export * from '../d'
      const e = () => import('pkg-e')
    `
    expect(extractImports(source, 'x.ts').sort()).toEqual(['../d', './c', '@scope/pkg-b/sub', 'pkg-a', 'pkg-e'])
  })

  it('同时读取 .vue 的 <script> 和 <script setup>，忽略模板', () => {
    const source = `
      <script lang="ts">
      export interface Props { a: string }
      import { x } from 'pkg-x'
      </script>
      <script setup lang="ts">
      import { motion } from 'motion-v'
      import { cn } from '@/registry/kokonut-vue/lib/utils'
      </script>
      <template><div :class="cn('a')">import('not-a-module')</div></template>
    `
    expect(extractImports(source, 'X.vue').sort()).toEqual(['@/registry/kokonut-vue/lib/utils', 'motion-v', 'pkg-x'])
  })
})

describe('classifyImport', () => {
  const from = 'components/kokonut-vue/HoldButton/HoldButton.vue'

  it('npm 包取包名，去掉子路径', () => {
    expect(classifyImport('motion-v', from)).toEqual({ kind: 'package', name: 'motion-v' })
    expect(classifyImport('@lucide/vue/icons/x', from)).toEqual({ kind: 'package', name: '@lucide/vue' })
    expect(classifyImport('tailwind-merge/es5', from)).toEqual({ kind: 'package', name: 'tailwind-merge' })
  })

  it('vue 由使用方提供', () => {
    expect(classifyImport('vue', from)).toEqual({ kind: 'provided' })
  })

  it('registry 内部路径分成 utils、ui 和随条目安装的本地文件', () => {
    expect(classifyImport('@/registry/kokonut-vue/lib/utils', from)).toEqual({ kind: 'utils' })
    expect(classifyImport('@/registry/kokonut-vue/ui/dropdown-menu', from)).toEqual({ kind: 'ui', name: 'dropdown-menu' })
    expect(classifyImport('@/registry/kokonut-vue/composables/useClickOutside', from))
      .toEqual({ kind: 'local', path: 'composables/useClickOutside' })
  })

  it('相对路径按引用方所在目录解析', () => {
    expect(classifyImport('./useHold', from)).toEqual({ kind: 'local', path: 'components/kokonut-vue/HoldButton/useHold' })
    expect(classifyImport('../../../composables/useMobile', from)).toEqual({ kind: 'local', path: 'composables/useMobile' })
  })

  it('其他别名和 Node 内置模块不允许', () => {
    expect(classifyImport('@/lib/utils', from).kind).toBe('invalid')
    expect(classifyImport('~/x', from).kind).toBe('invalid')
    expect(classifyImport('node:fs', from).kind).toBe('invalid')
  })
})
