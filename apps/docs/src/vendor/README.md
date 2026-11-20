# 第三方组件

`ui/` 是 shadcn-vue 的官方基础组件（new-york-v4 风格），用 `shadcn-vue add textarea dropdown-menu drawer button card` 生成后原样复制进来，
只把 CLI 写错的 `import { cn } from "cn"` 改回了 `"@/lib/utils"`。

kokonut-vue 的组件用 `@/registry/kokonut-vue/ui/<name>` 引用它们（registry 里记为 shadcn-vue 的 registryDependency，用户安装时由 CLI 装到用户自己的 ui 目录）；
在本仓库里这个别名指向这里，仅供文档站演示和类型检查使用，不随 registry 分发。

## 例外：button 用上游的样式

`ui/button/index.ts` 的 `buttonVariants` 改成了上游 Kokonut UI 文档站自带的 `components/ui/button.tsx` 的样式（zinc 配色、`h-10`、带偏移的聚焦环），
不是 shadcn-vue new-york-v4 的样式。演示环境要和上游一致，parity 量到的才是组件本身的差异（particle-button 用 new-york-v4 时差 5–9%，换成上游样式后 0.00–0.09%）。
用户项目里装的是他们自己 shadcn-vue 风格的 Button，这和上游用户拿到的是 shadcn 官方 Button 一样。其他基础组件出现同样的问题时照此处理，并在这里记一笔。

