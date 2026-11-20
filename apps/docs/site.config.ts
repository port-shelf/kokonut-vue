/** 站点地址只在这里定义一次：registry 生成脚本、llms.txt 和文档页都从这里读取（FR-10）。 */
export const SITE_URL = 'https://kokonut-vue.github.io/kokonut-vue'

/** Vite 的 base，必须和 SITE_URL 的路径部分一致。 */
export const SITE_BASE = '/kokonut-vue/'

/** 用户在 components.json 的 registries 里登记的命名空间。 */
export const REGISTRY_NAMESPACE = '@kokonut-vue'

export function registryItemUrl(name: string): string {
  return `${SITE_URL}/r/${name}.json`
}
