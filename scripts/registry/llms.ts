/** 根据 registry.json 生成 llms.txt，给 AI agent 一个可读的条目索引（FR-5）。 */
import { REGISTRY_NAMESPACE, registryItemUrl, SITE_URL } from '../../apps/docs/site.config.ts'

export interface RegistryJson {
  items: Array<{ name: string, type: string, title?: string, description?: string }>
}

const SECTIONS: Array<{ type: string, heading: string }> = [
  { type: 'registry:component', heading: 'Components' },
  { type: 'registry:composable', heading: 'Composables' },
  { type: 'registry:lib', heading: 'Utilities' },
]

export function renderLlmsTxt(registry: RegistryJson): string {
  const lines = [
    '# kokonut-vue',
    '',
    '> Unofficial Vue 3 port of Kokonut UI, distributed as a shadcn-vue registry. Not affiliated with Kokonut UI.',
    '',
    `Docs: ${SITE_URL}/`,
    '',
    'Install an item with the shadcn-vue CLI, either by URL:',
    '',
    `    npx shadcn-vue@latest add ${registryItemUrl('<name>')}`,
    '',
    `or by namespace after adding \`"${REGISTRY_NAMESPACE}": "${registryItemUrl('{name}')}"\` to \`registries\` in components.json:`,
    '',
    `    npx shadcn-vue@latest add ${REGISTRY_NAMESPACE}/<name>`,
  ]

  for (const { type, heading } of SECTIONS) {
    const entries = registry.items.filter(item => item.type === type)
    if (entries.length === 0)
      continue
    lines.push('', `## ${heading}`, '')
    for (const item of entries)
      lines.push(`- [${item.title ?? item.name}](${registryItemUrl(item.name)}): ${item.description ?? ''}`.trimEnd())
  }
  return `${lines.join('\n')}\n`
}
