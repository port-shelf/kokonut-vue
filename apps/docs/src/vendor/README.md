# 第三方组件

`ui/` 是 shadcn-vue 的官方基础组件（new-york-v4 风格），用 `shadcn-vue add textarea dropdown-menu drawer button card` 生成后原样复制进来，
只把 CLI 写错的 `import { cn } from "cn"` 改回了 `"@/lib/utils"`。

kokonut-vue 的组件用 `@/registry/kokonut-vue/ui/<name>` 引用它们（registry 里记为 shadcn-vue 的 registryDependency，用户安装时由 CLI 装到用户自己的 ui 目录）；
在本仓库里这个别名指向这里，仅供文档站演示和类型检查使用，不随 registry 分发。
