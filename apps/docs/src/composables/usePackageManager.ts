import type { Ref } from 'vue'
import { onMounted, ref, watch } from 'vue'

export const PACKAGE_MANAGERS = ['pnpm', 'npm', 'yarn', 'bun'] as const
export type PackageManager = typeof PACKAGE_MANAGERS[number]

/** 运行一次性命令的写法。 */
export const RUNNERS: Record<PackageManager, string> = {
  pnpm: 'pnpm dlx',
  npm: 'npx',
  yarn: 'yarn dlx',
  bun: 'bunx --bun',
}

/** 安装依赖的写法。 */
export const ADDERS: Record<PackageManager, string> = {
  pnpm: 'pnpm add',
  npm: 'npm install',
  yarn: 'yarn add',
  bun: 'bun add',
}

const KEY = 'kv-pm'
// 页面上所有命令框共用一个选择。
const current = ref<PackageManager>('pnpm')
let loaded = false

export function usePackageManager(): Ref<PackageManager> {
  onMounted(() => {
    if (loaded)
      return
    loaded = true
    try {
      const saved = localStorage.getItem(KEY)
      if ((PACKAGE_MANAGERS as readonly string[]).includes(saved ?? ''))
        current.value = saved as PackageManager
    }
    catch {}
    watch(current, (value) => {
      try {
        localStorage.setItem(KEY, value)
      }
      catch {}
    })
  })
  return current
}
