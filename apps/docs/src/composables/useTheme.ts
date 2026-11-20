import type { Ref } from 'vue'
import { onMounted, readonly, ref } from 'vue'

export type ThemeChoice = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'
const ORDER: ThemeChoice[] = ['system', 'light', 'dark']
const KEY = 'kv-theme'

// 整个站点共用一份主题状态：顶栏的主题按钮和组件演示（比如 switch-button）改的是同一个东西。
const choice = ref<ThemeChoice>('system')
const resolved = ref<ResolvedTheme>('light')
let initialised = false

function read(): ThemeChoice {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  }
  catch {
    return 'system'
  }
}

function systemDark(): boolean {
  return matchMedia('(prefers-color-scheme: dark)').matches
}

/** 暗色用 <html> 上的 dark 类表示，和 shadcn-vue、上游文档站一致。 */
function apply(): void {
  resolved.value = choice.value === 'dark' || (choice.value === 'system' && systemDark()) ? 'dark' : 'light'
  document.documentElement.classList.toggle('dark', resolved.value === 'dark')
}

function setChoice(next: ThemeChoice): void {
  choice.value = next
  try {
    localStorage.setItem(KEY, next)
  }
  catch {}
  apply()
}

export interface Theme {
  /** 用户的选择：跟随系统、亮色或暗色。 */
  choice: Readonly<Ref<ThemeChoice>>
  /** 实际生效的主题。 */
  resolved: Readonly<Ref<ResolvedTheme>>
  /** 依次切换 跟随系统 → 亮色 → 暗色。 */
  cycle: () => void
  /** 直接设成亮色或暗色（组件演示用，比如 switch-button 的 theme-change 事件）。 */
  setTheme: (theme: ResolvedTheme) => void
}

/**
 * 亮色 / 暗色 / 跟随系统。首次绘制前由 index.html 里的脚本先定好；这里在挂载后读出选择并负责切换。
 * 预渲染时一律按 system / light 输出，挂载后再读 localStorage，避免水合不一致。
 */
export function useTheme(): Theme {
  onMounted(() => {
    if (initialised)
      return
    initialised = true
    choice.value = read()
    apply()
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply)
    // 组件自己切了 <html> 的 dark 类时（比如 switch-button 没接 theme-change 的情况），让状态跟上。
    new MutationObserver(() => {
      const dark = document.documentElement.classList.contains('dark')
      if ((resolved.value === 'dark') !== dark)
        resolved.value = dark ? 'dark' : 'light'
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  })
  return {
    choice: readonly(choice),
    resolved: readonly(resolved),
    cycle: () => setChoice(ORDER[(ORDER.indexOf(choice.value) + 1) % ORDER.length]!),
    setTheme: theme => setChoice(theme),
  }
}
