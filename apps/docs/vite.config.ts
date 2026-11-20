import process from 'node:process'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { SITE_BASE } from './site.config.ts'

export default defineConfig({
  base: SITE_BASE,
  plugins: [vue(), tailwindcss()],
  // 预览工具通过 PORT 指定端口，避免和其他本地项目冲突。
  server: { port: Number(process.env.PORT) || 5173 },
  ssgOptions: {
    // 每个路由一个 <路径>/index.html，GitHub Pages 不需要服务器重写（FR-10）。
    dirStyle: 'nested',
    beastiesOptions: false,
  },
  resolve: {
    // 写法和组件源码里的 import 一致，见 registry/items.ts 顶部说明。更具体的别名放前面。
    alias: [
      // shadcn-vue 的基础组件：用户安装时由 CLI 装到他们自己的 ui 目录；这里指向文档站自带的一份（src/vendor/README.md）。
      { find: '@/registry/kokonut-vue/ui', replacement: fileURLToPath(new URL('./src/vendor/ui', import.meta.url)) },
      // 演示直接引用 registry 里的源码，代码标签页展示的也是同一份文件（FR-6）。
      { find: '@/registry/kokonut-vue', replacement: fileURLToPath(new URL('../../registry', import.meta.url)) },
      // shadcn-vue 基础组件里的 cn。
      { find: '@/lib/utils', replacement: fileURLToPath(new URL('../../registry/lib/utils.ts', import.meta.url)) },
    ],
  },
})
