import process from 'node:process'
import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

// 测试结果不能随外部 NODE_ENV 变，要和 CI（不设 NODE_ENV）一样：
// Vue 在 production 下会跳过 `component:emit` 通知，@vue/test-utils 的 emitted() 靠它记录事件。
process.env.NODE_ENV = 'test'

export default defineConfig(async env => mergeConfig(await viteConfig(env), defineConfig({
  test: {
    environment: 'happy-dom',
    include: ['registry/**/*.test.ts', 'apps/docs/**/*.test.ts', 'scripts/**/*.test.ts', 'tests/**/*.test.ts'],
  },
})))
