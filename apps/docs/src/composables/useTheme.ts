import type { Ref } from 'vue'
import { onMounted, ref } from 'vue'

export type ThemeChoice = 'system' | 'light' | 'dark'
const ORDER: ThemeChoice[] = ['system', 'light', 'dark']
const KEY = 'kv-theme'

function read(): ThemeChoice {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  }
  catch {
    return 'system'
  }
}

function apply(choice: ThemeChoice): void {
  const dark = choice === 'dark' || (choice === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
}

/**
 * 亮色 / 暗色 / 跟随系统。首次绘制前由 index.html 里的脚本先定好，这里只负责切换。
 * 预渲染时一律按 system 输出，挂载后再读 localStorage，避免水合不一致。
 */
export function useTheme(): { choice: Ref<ThemeChoice>, cycle: () => void } {
  const choice = ref<ThemeChoice>('system')
  onMounted(() => {
    choice.value = read()
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => apply(choice.value))
  })
  function cycle(): void {
    choice.value = ORDER[(ORDER.indexOf(choice.value) + 1) % ORDER.length]!
    try {
      localStorage.setItem(KEY, choice.value)
    }
    catch {}
    apply(choice.value)
  }
  return { choice, cycle }
}
