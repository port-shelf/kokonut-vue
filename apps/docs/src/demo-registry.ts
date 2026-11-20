import type { Component } from 'vue'

/**
 * 演示：src/demos/<slug>.vue，组件移植时一起写（对应上游 mdx 里 <Preview> 中的用法）。
 * 演示直接 import registry 里的源码，代码标签页展示的也是同一份文件。
 */
const demos = import.meta.glob<{ default: Component }>('./demos/*.vue')

/** 组件源码，按 registry 里的路径（如 components/kokonut-vue/HoldButton/HoldButton.vue）取，点开代码标签时才加载。 */
const sources = import.meta.glob<string>(
  ['../../../registry/components/kokonut-vue/**/*.{vue,ts}', '!**/*.test.ts'],
  { query: '?raw', import: 'default' },
)

export function demoLoader(slug: string): (() => Promise<{ default: Component }>) | undefined {
  return demos[`./demos/${slug}.vue`]
}

export function sourceLoader(registryPath: string): (() => Promise<string>) | undefined {
  return sources[`../../../registry/${registryPath}`]
}
