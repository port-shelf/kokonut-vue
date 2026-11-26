# kokonut-vue

[English](README.md) | 简体中文

> **非官方移植，与 Kokonut UI 无隶属关系。** kokonut-vue 是 [Kokonut UI](https://kokonutui.com) 的社区 Vue 3 移植，不由 Kokonut UI 的作者维护，也没有得到他们的认可。

kokonut-vue 把 Kokonut UI 全部 116 个动画组件移植到了 Vue 3，以 [shadcn-vue](https://www.shadcn-vue.com) registry 的形式分发。CLI 会把组件源码复制进你的项目，装好之后可以随意修改。

- **文档和演示：** <https://port-shelf.github.io/kokonut-vue/>，提供 English、简体中文、日本語、한국어 四种语言。
- **对应的上游版本：** [`kokonut-labs/kokonutui@655ec61`](https://github.com/kokonut-labs/kokonutui/tree/655ec61161aff87721e4c60c3cc4dc3329f3e80e)（2026-11-16）。

| 分类 | 组件数 |
| --- | --- |
| AI | 27 |
| 背景（Backgrounds） | 10 |
| 卡片（Cards） | 17 |
| 导航（Navigation） | 10 |
| 输入（Inputs） | 16 |
| 媒体（Media） | 5 |
| 反馈（Feedback） | 5 |
| 文字（Text） | 10 |
| 按钮（Buttons） | 16 |

## 安装

前提是一个 Vue 3.5+ 项目，使用 Tailwind CSS v4，并已初始化 shadcn-vue：

```bash
npx shadcn-vue@latest init
```

用完整地址添加组件，不需要其他配置：

```bash
npx shadcn-vue@latest add https://port-shelf.github.io/kokonut-vue/r/hold-button.json
```

如果想用短名安装，先在 `components.json` 里登记一次命名空间：

```json
{
  "registries": {
    "@kokonut-vue": "https://port-shelf.github.io/kokonut-vue/r/{name}.json"
  }
}
```

```bash
npx shadcn-vue@latest add @kokonut-vue/hold-button
```

文件会放到这些位置：

- **组件：** `components/kokonut-vue/<Name>/`。
- **composable：** 你项目的 composables 目录。
- **`cn` 工具函数：** 沿用 `shadcn-vue init` 生成的那个。

每个组件的文档页都列出了它的属性和会安装的依赖包。动画使用 [motion-v](https://motion.dev/docs/vue)，图标来自 [@lucide/vue](https://lucide.dev)。

给 LLM 用的索引在 [`llms.txt`](https://port-shelf.github.io/kokonut-vue/llms.txt)。

## 和上游有多接近

每个组件都和线上的 Kokonut UI 做过对照。

- **对照方法：** 用 Playwright 在同一个假时钟下渲染两边，再对比截图。覆盖静止状态，以及按脚本执行的一组交互：悬停、按下、拖动、按键和输入。
- **通过标准：** 差异像素不超过 1%。
- **例外：** 只有 `spoiler-text` 一个组件列入例外清单，改为人工核对。

看得出来的差别大多是无障碍修正。上游达不到 WCAG 2.1 AA 的地方，我们做了能达标的最小改动：

- 文字和占位符太浅，看不清；
- 按钮没有可见的键盘焦点；
- 图标是控件或其状态的唯一提示，但对比度不够。

每一处改动连同改动前后的对比度，都记录在 [`registry/a11y-adjustments.json`](registry/a11y-adjustments.json)，97 个组件共 442 条。

## 演示里的图片

有几个照片类演示从 [Unsplash](https://unsplash.com) 加载图片，地址和上游相同，适用 [Unsplash License](https://unsplash.com/license)。本仓库不包含这些图片。涉及的组件有 clip-trimmer、contact-sheet、focal-point-picker、lightbox-grid、photo-straighten 和 rain-glass-background。在你自己的项目里，请通过它们的 `src`、`frames` 或 `images` 属性传入自己的图片。

## 开发

需要 Node 22.18+ 或 24.11+，以及 pnpm 11.21+。

```bash
pnpm install
```

```bash
pnpm dev
```

```bash
pnpm check
```

`pnpm dev` 启动文档站。`pnpm check` 会依次执行：

- registry 和 manifest 检查；
- i18n 检查；
- lint、类型检查和测试；
- 完整构建。

其他命令：

- `pnpm upstream:fetch` 把锁定的上游提交检出到 `.upstream/`。`pnpm upstream:status` 显示那之后上游改了什么。
- `pnpm parity [slug]` 和 `pnpm parity --steps [slug]` 和 kokonutui.com 做截图对照。需要 Playwright 的 Chromium（`pnpm exec playwright install chromium`）和网络。
- `pnpm contrast <前景> <背景>` 计算 Tailwind 颜色的 WCAG 对比度，支持半透明叠加。无障碍记录里的对比度就是用它算的。

详细说明见这两份文档：

- **移植指南：** [`docs/porting.md`](docs/porting.md) 是逐个组件的移植说明。
- **规格：** [`docs/specs/2026-11-19-kokonut-vue-port.md`](docs/specs/2026-11-19-kokonut-vue-port.md) 是完整的规格和变更记录。

推送到 `main` 后，文档站和 registry 的 JSON 会自动部署到 GitHub Pages（[`.github/workflows/pages.yml`](.github/workflows/pages.yml)）。

## 许可证

- **kokonut-vue：** [MIT](LICENSE)。
- **Kokonut UI：** 同样是 MIT，(c) 2025 kokonutUI。它的许可证全文和其他第三方声明见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。
