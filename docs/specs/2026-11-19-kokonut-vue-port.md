---
title: kokonut-vue：Kokonut UI 的 Vue 3 移植
status: in-progress      # draft → confirmed → in-progress → done
created: 2026-11-19
project: kokonut-vue
---

# kokonut-vue：Kokonut UI 的 Vue 3 移植

> 一句话需求：把 Kokonut UI（React 动画组件库）完整移植成 Vue 3 版，参考 astryx-vue 的经验。

## 1. 现状与定位
- 项目定位：Kokonut UI 的非官方 Vue 3 移植，组件一一对应、视觉和交互保持一致，用 shadcn-vue registry 复制源码的方式分发，面向使用 Vue 3、Tailwind v4 和 shadcn-vue 的开发者。
- 为什么做：Kokonut UI 只有 React 版，npm 和 GitHub 上都没找到 Vue 移植。和它同类的 Animate UI 已经由作者自己出了 Vue 版，这条路线有人用。

上游快照（以下所有数字都基于这个提交）：
- 仓库 `kokonut-labs/kokonutui`，提交 `655ec61161aff87721e4c60c3cc4dc3329f3e80e`（2026-11-16），MIT 许可。
- 116 个组件放在 `components/kokonutui/*.tsx`，共约 7.6 万行。另有 4 个 hook（auto-resize-textarea、click-outside、copy-to-clipboard、mobile）和 1 个工具函数 `lib/utils.ts`（`cn`）。
- 文档页在 `content/docs/<category>/<slug>.mdx`，包含 frontmatter（title、description、keywords、icon）和演示。属性表不写在 mdx 里，而是在构建时由 `lib/component-api.ts` 解析组件的 TypeScript 源码生成（含属性的 JSDoc 说明）。上游另有 10 个 Kokonut UI Pro 付费预览页（如 pay-button），没有开源代码，不在移植范围内。9 个分类（不含 Pro 预览页）：ai 27、cards 17、inputs 16、buttons 16、backgrounds 10、texts 10、navigation 10、media 5、feedback 5。
- 依赖情况：`@/lib/utils` 被 116 个组件引用，`lucide-react` 50 个，`motion/react` 32 个（registry 里声明了 motion 的有 69 个），`class-variance-authority` 3 个；`next/image` 4 个，`next/link` 2 个，`next/navigation` 1 个；`react-dom`（createPortal）3 个；shadcn 基础组件 button 5 个、textarea 2 个、dropdown-menu 2 个、drawer 1 个、card 1 个。
- motion API 用法（按出现次数，含 import 和使用处）：AnimatePresence 439、MotionConfig 111、useReducedMotion 94、animate() 86、useMotionValue 78、useTransform 49、layoutId 36、layout 15、LayoutGroup 9、useInView 6、Reorder 6，其余零星。React 方面：useId 87、useLayoutEffect 60、createPortal 2。
- 上游更新非常快：最近 3 个月有 717 个提交，每次新增约 5 个组件，也会删掉一些组件。

可以复用的现有项目经验（`/Users/tu/code/github/astryx-vue`）：

| 经验 | 位置 | 现在怎么做 | 和本项目的关系 |
|---|---|---|---|
| 上游锁定 | `package.json` 的 `upstream` 字段 | 记录上游仓库、版本和 commit | 复用这种做法 |
| 工程规范 | `pnpm-workspace.yaml` 里的 catalogs、`engines`、`eslint.config.mjs`、`vitest.config.ts` | pnpm 严格 catalog，用 antfu 的 eslint 配置，vitest 配 happy-dom | 复用配置风格和版本 |
| 发布前检查 | `scripts/check-*.mjs` 和 `pnpm check` | 一条命令跑完边界、lint、类型、测试、构建检查 | 复用这种模式，检查项换成本项目的 |
| 视觉对比和无障碍扫描 | `scripts/swarm/visual-compare.mjs`、`a11y-scan.mjs` | 用 playwright 截图，pixelmatch 对比，axe 扫描 | 改写成"上游页面和我们的页面对比" |
| 非官方声明 | `README.md`、`THIRD_PARTY_NOTICES.md` | 页面顶部写明"非官方"，附上原项目许可证 | 照抄这种写法 |
| 部署 | wrangler（Cloudflare） | 文档站部署到 Cloudflare | **不复用**：改用 GitHub Pages，见 FR-10 |
| 文档站 | KawaPress 加 UnoCSS | — | **不复用**：组件用 Tailwind v4，文档站改用 Vite 加 Vue 自建，样式体系保持一致 |

## 2. 对标参考
| 产品 | 做法 | 借鉴 | 不采用 |
|---|---|---|---|
| [Inspira UI](https://github.com/unovue/inspira-ui)（约 5.1k ⭐） | 把 Aceternity UI 和 Magic UI 移植到 Vue，用 shadcn-vue registry 分发，文档站用 Nuxt | 证明 Vue 用户接受"复制源码"的动画组件；借鉴组件目录结构和安装文案 | Nuxt 文档站太重；只有英文 |
| [Animate UI Vue](https://animate-ui.com/vue)（`@animate-ui/vue`） | 原作者维护，基于 Reka UI 和 motion-v，用自己的 CLI 分发 | 验证了 motion-v 能承载同类动画；`npx skills add` 这种给 AI agent 用的入口 | 自建 CLI，维护成本高 |
| [shadcn-vue](https://www.shadcn-vue.com/docs/registry/getting-started) | 是 shadcn/ui 的移植，提供 `shadcn-vue build` 和命名空间 registry | 直接用它的 registry 格式、构建命令和 `@namespace/item` 安装方式 | — |
| Kokonut UI 上游 | registry 条目手写，`check:registry` 校验 import 和声明的依赖一致，提供 `llms.txt` | 照搬依赖校验和 `llms.txt` | Next.js 和 Fumadocs |

结论：分发和工具链跟着 shadcn-vue 的 registry 走，工程规范沿用 astryx-vue，核心难点在于 116 个组件的数量，以及持续跟进上游。

## 3. 目标与非目标
目标：
- G1 首个公开版本（v1.0）覆盖上游快照里全部 116 个组件、4 个 hook 和 `cn`，每个都能用 `npx shadcn-vue add @kokonut-vue/<name>` 安装到全新的 Vite 加 Vue 3.5 加 Tailwind v4 项目里，并且直接能运行。
- G2 每个组件和上游在视觉和交互上保持一致：在 1280×720 视口下截图对比通过；做不到的有明确记录的例外清单。
- G3 文档站支持 en、zh、ja、ko 四种语言，每个组件一页，包含演示、源码和安装命令。
- G4 有可重复执行的上游同步流程：一条命令列出上游自锁定提交以来新增、修改、删除的组件。

非目标（v1.0 不做）：
- 不发 npm 包，不做 Nuxt 模块，也不自建 CLI。
- 不新增上游没有的组件，不加上游没有的属性或变体。
- 不支持 Vue 2，不支持 Tailwind v3，不做 UnoCSS 适配。
- 属性说明（props 的 JSDoc）不翻译，四种语言都显示英文；页面其他文案照常翻译。
- 不通过在 Vue 里跑 React 来包装组件（例如 Veaury）。

## 4. 用户与场景
- 用户：使用 Vue 3、Tailwind v4 和 shadcn-vue 的前端开发者，想要现成的动画组件，拿来就能改。
- 主流程：
  1. 在文档站按分类或搜索找到组件，看演示。
  2. 复制安装命令 `npx shadcn-vue@latest add @kokonut-vue/hold-button`，或者直接复制源码。
  3. 组件源码进入项目的 `components/kokonut-vue/`，依赖（motion-v、@lucide/vue、shadcn-vue 基础组件）自动安装。
  4. 照着演示页里的示例使用，或者改源码。

## 5. 功能需求

### FR-1 仓库骨架
- 描述：在 `port-shelf/kokonut-vue` 新建 pnpm monorepo，包含 `registry/`（组件源码）、`apps/docs`（文档站）、`scripts/`（同步和检查脚本）。
- 规则：Node 版本和 pnpm catalogs 的写法照抄 astryx-vue；运行时依赖只有 `vue`、`motion-v`、`@lucide/vue`、`clsx`、`tailwind-merge`、`class-variance-authority`、`reka-ui`；`package.json` 的 `upstream` 字段记录上游提交。
- 验收：
  - [x] Given 刚克隆的仓库 When 执行 `pnpm install && pnpm check` Then 全部通过。

### FR-2 组件移植规则
- 描述：上游每个 `components/kokonutui/<slug>.tsx` 对应一个 `registry/components/kokonut-vue/<PascalName>/` 目录，里面是 `<PascalName>.vue` 和 `index.ts`（导出组件和类型）。体量大的组件可以把逻辑拆到同目录的 `use<Name>.ts` 里。安装后落在用户项目的 `components/kokonut-vue/<PascalName>/`，避免和用户自己的组件重名。
- 规则（React 到 Vue 的对应关系，所有组件统一照此处理）：
  - 属性名不变（camelCase），默认值不变，类型用 `defineProps<Props>()` 加 `withDefaults` 声明；每个属性保留上游的英文 JSDoc（属性表从这里生成）。
  - Vue 化后新出现的属性、事件、插槽（`class`、`disabled`、`type`、`v-model` 的 `update:*`、由 ReactNode 属性拆出的具名插槽）也写一句简短的英文 JSDoc，属性表里不要出现空说明；试点的 7 个组件在 T10 开始前补齐。
  - cva 变体和公开类型放在 `index.ts`，组件从 `'.'` 引入（shadcn-vue 的惯例）。
  - 上游类型是 ReactNode 的文案属性（如 `holdingLabel`）：保留同名的 string 属性，另给一个同名的具名插槽放富内容；上游的 `children` 对应默认插槽，插槽的后备内容就是上游的默认文案。
  - `className` 用 Vue 的 class 透传，在根元素上用 `cn(...)` 合并；`children` 换成默认插槽；返回 ReactNode 的属性（render props）换成具名插槽或作用域插槽；`onXxx` 回调换成 `emit('xxx')`；受控的 `value`/`onChange` 换成 `v-model`（`defineModel`）。
  - 引用 registry 内部文件一律写成 `@/registry/kokonut-vue/...`（`lib/utils`、`ui/<name>`、`composables/<useX>`），shadcn-vue 安装时会改写成用户的别名；不能写 `@/lib/utils` 这类用户项目别名。
  - `onXxx` 回调一般换成 emit；上游依赖回调返回值时（如 ai-prompt 的 `onSubmit` 返回 Promise 并接收 AbortSignal）保留为函数属性，`@submit` 和 `:on-submit` 都能用。
  - `defineProps` / `withDefaults` 会被提升，不能引用 script setup 里的常量：大的默认数组或对象放到同目录的 `defaults.ts`。
  - 模板表达式里不写 `//` 注释，用 HTML 注释；上游用 biome-ignore 关掉的规则，用对应的 `<!-- eslint-disable-next-line vue-a11y/... -->`，不为了过 lint 改结构。
  - 取 DOM 元素用 `useTemplateRef('key')`；包了一层的组件（如 shadcn-vue 的 Textarea 不转发 ref）用 `useTemplateRef<ComponentPublicInstance>` 再取 `.$el`。不要用 `ref="变量名"` 绑定 setup 变量：Vite 模板默认开启 noUnusedLocals，vue-tsc 会把这种变量报成未使用，用户项目会编译失败（2026-11-19 在 vue-tsc 3.3 上实测）。
  - `forwardRef` 和 `useImperativeHandle` 换成 `defineExpose`；`useLayoutEffect` 换成 `onMounted` 或 `watch(..., { flush: 'post' })`；`useId` 换成 Vue 的 `useId()`；`createPortal` 换成 `<Teleport to="body">`。
  - `motion/react` 换成 `motion-v`（`<motion.div>`、`AnimatePresence`、`MotionConfig`、`useReducedMotion`、`useMotionValue`、`useTransform`、`animate`）；`lucide-react` 换成 `@lucide/vue`。
  - `next/navigation` 的 `usePathname` 换成挂载后读取的 `window.location.pathname`（并监听 `popstate`），不引入路由依赖；
  - React 的 `onClickCapture`、冒泡的 `onBlur`、调用 `preventDefault` 的处理器分别对应 `@click.capture`、`@focusout`、`@dragstart.prevent` 这类写法；
  - `next/image` 换成 `<img>`，并保留 `width`、`height`、`loading="lazy"`；`next/link` 换成 `<a>`，`href` 属性不变；`next/navigation` 的用法改为通过属性或事件交给使用方处理。
  - canvas 和其他命令式效果：把整段效果写成一个返回清理函数的 `setup()`，在 `onMounted` 里调用；清理函数存在 script setup 里的变量中，`onBeforeUnmount` 和监听属性的 `watch` 都先清理再重跑，对应 React 的 effect 和依赖数组。属性在 `setup()` 里读，保证重跑时拿到新值。被命令式改写样式的元素不要再绑 `:style`。
  - 上游用 `children === undefined` 区分“没传内容就显示默认内容、传 null 就什么都不显示”时，用 `$slots.default` 是否存在来判断，不用插槽后备内容（空插槽也会触发后备内容）。
  - Vue 会把文字和行内元素之间的换行压缩成一个空格，JSX 不会：像 `Notifications<span>4</span>` 这种紧挨着的写法要写在同一行。
  - v-for 里每一项的 DOM 引用用函数 ref 存进普通的 Map（不放进响应式状态）。
  - ESLint 的关闭注释用 `vue-a11y/` 前缀（写成 `vuejs-accessibility/` 不会生效）。
  - 上游自己的颜色没通过对比度检查（真实问题，不是误报）时，按 WCAG AA 做最小的调整，记进 `registry/a11y-adjustments.json`：位置、文件、上游的类、我们的类、亮色和暗色下调整前后的对比度、核对日期（用户 2026-11-19 确认这个做法）。`registry/a11y-adjustments.test.ts` 检查记录和源码一致、调整后达到 4.5:1。例：notification-stack 的时间文字 `text-zinc-400` 改为 `text-zinc-500 dark:text-zinc-400`，亮色 2.63:1 → 4.83:1。
  - 组件根节点被 `MotionConfig` / `LayoutGroup` 包住时，用 `inheritAttrs: false`，把 `$attrs` 和 `cn(..., props.class)` 绑到真正的根元素上。
  - `onMounted` 里创建的 ResizeObserver 等在 `onBeforeUnmount` 里断开；保存句柄的变量先声明再使用。
  - `<label :for>` 绑定的是动态 id 时 `vue-a11y/label-has-for` 会误报，用带原因的关闭注释。
  - 事件名用小写原生写法：`@pointermove`，不要写 `@pointer-move`（会被当成不存在的 `pointer-move` 事件）。
  - 不为文档站的环境给组件打补丁：组件在用户项目里的环境是 shadcn-vue init 之后的样子（body 16px、行高 1.5、边框默认 `--border`），文档站的演示区和浮层必须提供同样的环境；对比不一致时先查环境，不往组件里加 `leading-*`、`border-border` 这类上游没有的类。
  - 需要吸附点（snap points）等 shadcn-vue 封装没暴露的能力时，可以直接用 `reka-ui` 的原语组合（smooth-drawer 用了 reka 的 `DrawerPortal`、`DrawerContent`）。
  - 去掉 `"use client"`。所有访问 `window`、`document`、canvas 的代码都放到 `onMounted` 之后，保证 SSR 安全。
  - 保留上游的 `prefers-reduced-motion` 降级行为。
- 验收：
  - [ ] Given 任意组件 When 在 `@vue/server-renderer` 下渲染 Then 不抛错，也不访问 `window`。
  - [ ] Given 任意组件 When 用 vue-tsc 检查 Then 没有类型错误，也没有 `any` 形式的属性。
  - [ ] Given 上游演示页里的用法 When 换成 Vue 写法放进我们的演示页 Then 每个属性组合都能渲染。

### FR-3 hook 和工具函数
- 描述：4 个 hook 移植成 composable，放在 `registry/composables/`（`useAutoResizeTextarea`、`useClickOutside`、`useCopyToClipboard`，以及 `useMobile.ts` 导出的 `useIsMobile`，和上游函数名一致）；`cn` 放在 `registry/lib/utils.ts`。`useAutoResizeTextarea` 改为接收目标元素（`useAutoResizeTextarea(textarea, { minHeight, maxHeight })`），不再返回 `textareaRef`，原因见 FR-2 关于 `useTemplateRef` 的规则。
- 规则：不引入 VueUse，保持和上游一样零额外依赖。作为 registry 条目时，类型分别是 `registry:composable`（shadcn-vue 专门的类型，装到用户的 composables 目录）和 `registry:lib`。
- 验收：
  - [x] 每个 composable 都有 vitest 单元测试，并且测试通过。

### FR-4 shadcn 基础组件依赖
- 注意：shadcn-vue 2.9 的 drawer 基于 reka-ui 的 Drawer（仿 Base UI），不是 vaul-vue；它的 DrawerContent 不处理吸附点偏移，也不能给遮罩和 portal 传 class。
- 描述：上游通过 `registryDependencies` 引用的 button、textarea、dropdown-menu、drawer、card 改为直接引用 shadcn-vue 官方组件，我们不再重新分发。
- 验收：
  - [ ] Given 一个没装过 shadcn-vue 组件的项目 When 安装 `@kokonut-vue/ai-prompt` Then textarea 和 dropdown-menu 被自动装上，组件可以运行。

### FR-5 Registry 构建与校验
- 描述：`registry/registry.json` 由 `scripts/registry/generate.ts` 根据 `registry/items.ts` 和源码里的 import 生成（提交进仓库，`pnpm registry:check` 校验它是最新的），然后用 `shadcn-vue build --cwd registry` 输出到 `apps/docs/public/r/*.json`，再随文档站一起部署。用户在 `components.json` 里配置 `"@kokonut-vue": "https://port-shelf.github.io/kokonut-vue/r/{name}.json"` 后，就可以按命名空间安装；也支持直接用 URL 安装。
- 规则：
  - 条目只手写名字、类型、文件和描述；`dependencies` 和 `registryDependencies` 从 import 推导，所以不会和代码不一致（比上游手写再校验更省事）。
  - npm 包必须在根 `package.json` 里以 `catalog:runtime` 声明，否则报错；`vue` 由用户提供，不写进依赖。
  - `@/registry/kokonut-vue/ui/<name>` 记为 shadcn-vue 官方组件 `<name>`；引用其他条目的文件（composable、别的组件）时，记为那个条目的完整 URL，由它单独安装。**和上游不同**：上游把 hook 文件直接放进组件条目，但 shadcn-vue 在一个条目里混装组件和 composable 时，会把 composable 放到错误的嵌套目录（实测装到 `composables/kokonut-vue/composables/`）。
  - 文件路径相对 `registry/`，目录名就是安装位置：`lib/` → 用户的 lib，`composables/` → 用户的 composables，`components/kokonut-vue/` → 用户的 components 下的 `kokonut-vue/`。
  - `shadcn-vue build` 遇到不合法的条目只打日志不报错，所以 `scripts/registry/postbuild.ts` 会再检查每个条目都输出了带内容的 JSON，然后生成 `llms.txt`。
- 验收：
  - [x] Given 全部条目 When 执行 `pnpm registry:check` Then 没有遗漏或多余的依赖。
  - [ ] Given 一个新建的 `pnpm create vite`（vue-ts）项目，装好 Tailwind v4 并初始化 shadcn-vue When 依次安装 116 个组件并在一个页面里全部渲染 Then 构建通过，控制台没有错误（由 CI 里的冒烟脚本完成）。

### FR-6 文档站
- 描述：`apps/docs` 是一个 Vite 加 Vue 3 加 Tailwind v4 的单页应用，预渲染成静态页面。路由为 `/:locale/`（首页）、`/:locale/docs/:category/:slug`（组件页）、`/:locale/docs/installation`（安装说明）。
- 规则：
  - 组件页包含：标题、简介、演示（Preview）和源码（Code）两个标签页、安装命令（pnpm、npm、yarn、bun 四个标签页，各带复制按钮）、手动安装步骤（依赖列表和源码）。
  - 演示直接 import `registry/` 里的源码，代码标签页展示的就是同一份文件，保证所见即所得。
  - 侧边栏按上游的 9 个分类组织，顺序跟上游一致，每个组件带编号（如 BT-05，按本项目的顺序重新编号，不含 Pro 预览页）；顶部有搜索，可以按标题、简介和关键词匹配，支持多语言。
  - 组件页依次是：编号和分类、标题、简介、演示/代码框、安装命令（pnpm、npm、yarn、bun 标签）、安装、用法、属性、依赖、上一个/下一个；右侧是本页目录和“对照上游 React 版”链接。
  - 首屏的安装命令用完整 URL（`shadcn-vue@latest add https://.../r/<name>.json`），不需要任何配置就能复制使用；命名空间写法 `@kokonut-vue/<name>` 放在“安装”一节说明。
  - 属性表在构建时用 vue-component-meta 从组件源码提取（属性名、类型、默认值、JSDoc 说明、事件、插槽），和上游一样不手写。
  - 首页组件列表是按分类排列的“编号 + 名字”索引（和上游首页一致），不放 116 个实时演示；首屏放一个可交互的组件演示。
  - 支持亮色、暗色和跟随系统三种模式。
  - 优先保证 1280×720 视口下的显示效果：侧边栏、正文和演示区同屏可见，没有横向滚动条。
- 验收：
  - [ ] Given 1280×720 视口 When 打开任意组件页 Then 不滚动就能看到演示区的完整首屏，并且没有横向滚动。
  - [ ] Given 关闭了 JavaScript 的浏览器 When 打开组件页 Then 标题、简介和代码都可见（证明已经预渲染）。

### FR-7 四语言（en、zh、ja、ko）
- 描述：组件名（title）四种语言都用上游原名，不翻译，方便搜索、对照上游和安装；每个组件需要翻译的文案只有 description 和 keywords，从上游 mdx 的 frontmatter 中提取，存放在 `apps/docs/content/<locale>/<category>/<slug>.json`；界面文案放在 `apps/docs/i18n/<locale>.json`。
- 规则：en 是源语言，内容直接来自上游；其他三种语言初稿由 AI 翻译，再按术语表 `apps/docs/i18n/glossary.md` 校对。`pnpm i18n:check`（`scripts/i18n/check.ts`）检查：界面文案四种语言的键和 en 完全一致、值不为空、占位符一致；组件文案 en 覆盖全部 116 个，其他语言只能有 description 和 keywords、不能有 catalog 外的组件。组件文案缺译在 T17 之前用 `--allow-missing-content` 放行，只报告数量。缺失的翻译显示英文，并由检查脚本报告。语言切换后保持在当前页面；首次访问时根据 `navigator.language` 选择语言。
- 验收：
  - [ ] Given 116 个组件 When 执行 `pnpm i18n:check` Then 四种语言都没有缺失的键，也没有多余的键。

### FR-8 上游同步
- 描述：`scripts/upstream/` 提供以下命令：
  - `pnpm upstream:status <ref>`：对比锁定提交和 `<ref>`，列出新增、修改、删除的组件、hook 和文档。
  - `pnpm upstream:diff <slug>`：显示单个组件的上游 diff，供人工对照移植。
- 规则：`registry/manifest.json` 为每个组件记录所对应的上游文件 blob hash，用来判断某个组件是否已经和上游对齐。上游删除的组件，在我们这边保留一个版本周期并标记为 deprecated，下一版再删除。
- 验收：
  - [x] Given 锁定提交 When 对 `upstream/main` 执行 `upstream:status` Then 输出和 `git diff --stat` 对应路径的结果一致。（单测用模拟仓库验证；在真实上游 655ec61~60..655ec61 上两边都是 167 个文件）

### FR-9 一致性验证
- 描述：`pnpm parity` 用 playwright 对上游线上演示页和我们的演示页逐个截图，在 1280×720 视口、亮色和暗色两种模式下用 pixelmatch 对比。
- 规则：截图前开启 `prefers-reduced-motion: reduce` 并等待动画结束，用来消除动画时序带来的差异；随机或时间相关的组件（多数背景类、粒子类）设置固定种子，或者只截首帧。实在无法稳定对比的组件列入 `parity-exceptions.json`，写明原因并改为人工检查。同时用 axe 扫描，不能有 serious 或 critical 级别的问题。
- 交互对照：`pnpm parity --steps [slug ...]` 按 `scripts/parity/steps/<slug>.ts` 里的步骤，在上游和我们的页面上执行同样的操作（悬停、按住、拖动、按键、输入），假时钟逐步推进后截图对比；`strict` 步骤（静止状态）超过阈值即失败，`info` 步骤（动画中途）只记录。每个组件移植时都要写步骤文件。
- 验收：
  - [ ] Given 116 个组件 When 执行 `pnpm parity` Then 除例外清单外，差异像素都在阈值内（初始阈值 1%，试点阶段校准）。
  - [ ] 例外清单不超过 15 个组件，而且每个都有人工核对记录。

### FR-10 发布与部署
- 描述：文档站和 `/r/*.json` 一起用 GitHub Actions 部署到 GitHub Pages，地址 `https://port-shelf.github.io/kokonut-vue/`（项目站点，Vite 的 `base` 设为 `/kokonut-vue/`）。每个路由都预渲染出自己的 `index.html`，另生成 `404.html`，不依赖服务器重写。README 提供中英两种语言，顶部写明"非官方移植，与 Kokonut UI 无隶属关系"；`THIRD_PARTY_NOTICES.md` 附上上游的 MIT 许可证全文。
- 验收：
  - [x] Given 线上站点 When 在全新项目中执行 `npx shadcn-vue@latest add @kokonut-vue/hold-button` Then 安装成功并能渲染。（2026-11-26：shadcn-vue 2.9.0 在 Vite + Vue 3.5 + Tailwind v4 的空项目里 `init -d` 后登记命名空间，`add @kokonut-vue/hold-button` 装上组件和 motion-v、@lucide/vue、class-variance-authority，`vue-tsc` 和构建通过，按住后触发 holdComplete）

## 6. 数据与接口
- `registry/a11y-adjustments.json`：`{ [slug]: [{ where, file, upstream, ours, contrast: { light, dark: { background, before, after } }, checkedAt }] }`，上游配色对比度不足时我们做的调整。
- `registry/a11y-false-positives.json`：`{ [slug]: { rules: string[], reason, checkedAt } }`，核实过的 axe 误报，只跳过列出的规则；原因里要写清计算依据（例：hold-button 的 color-contrast，axe 不识别 clip-path）。
- `registry/registry.json`：shadcn-vue 的 registry schema，`name` 为 `kokonut-vue`，组件 `name` 和上游 slug 相同（如 `hold-button`）。
- `registry/manifest.json`：`{ [条目名]: { upstreamPath, upstreamBlob, status: "ported" | "deprecated" } }`，包括组件、composable 和 utils。分类从 catalog.json 取，不重复记。
- `package.json` 里的 `upstream` 字段：`{ repository, commit, syncedAt }`。
- `registry/parity-exceptions.json`：`{ [slug]: { reason, checkedAt } }`，最多 15 个，`pnpm parity` 会检查格式。
- 线上地址：`https://port-shelf.github.io/kokonut-vue/r/<slug>.json`。地址只在 `apps/docs/site.config.ts` 里定义一次，脚本和文档页都从这里读取。

## 7. 界面与交互
- 文档站布局沿用上游：左侧是分类侧边栏，中间是正文，组件页内用标签页切换演示和代码。视觉风格尽量贴近上游，让用户一眼认出是 Kokonut 的 Vue 版，同时页面上始终标明"非官方"。
- 首页：标题和介绍、浏览和搜索按钮、一个可交互的组件演示、安装命令，下面是按分类排列的“编号 + 名字”索引，分类筛选条吸顶。
- 状态：演示组件懒加载，加载时显示骨架；组件出错时显示错误边界，内容为"这个演示加载失败"和"查看源码"。
- 文档站动工前，先按 UI 工作流程做 HTML 效果图，在 1280×720 下评审。效果图在 `docs/previews/`（2026-11-19 评审通过），视觉沿用上游：纯白/纯黑底、发丝线、Geist 和 Geist Mono、绿色组件编号、黑色胶囊主按钮；顶栏始终有“非官方 Vue 移植”标记。

## 8. 边界与异常
- 上游在移植期间继续更新：移植以锁定提交为准，全部完成后统一执行一次 `upstream:status` 追平差异，再发布 v1.0。
- motion-v 不支持某个 API（重点关注 Reorder、layoutId 和 LayoutGroup 的组合、`animate()` 的序列写法）：先在试点阶段验证。确实不支持的，用 WAAPI 或自己写的 composable 实现，并在组件文档里注明。
- 用户项目没有用 Tailwind v4：安装文档写明这是前提条件，不做兼容。
- canvas 组件在 SSR 或不可见的标签页中运行：只在 `onMounted` 之后启动，并在 `onBeforeUnmount` 时取消 `requestAnimationFrame`；页面不可见时暂停（如果上游有这个行为就跟上游一致）。
- 上游组件依赖外部图片或资源：替换为仓库内 `apps/docs/public/` 中的资源，或者使用上游已有的同源 URL，并在 README 中注明来源。

## 9. 技术方案要点
- 复用（照抄配置风格，不是代码依赖）：astryx-vue 的 `pnpm-workspace.yaml` catalogs、`eslint.config.mjs`、`vitest.config.ts`、`scripts/swarm/visual-compare.mjs`、`scripts/swarm/a11y-scan.mjs`、`THIRD_PARTY_NOTICES.md` 的写法。
- 新增：
  - `registry/**`：`components/kokonut-vue/` 下 116 个组件、`composables/` 下 4 个 composable、`lib/utils.ts`，以及条目清单 `items.ts` 和生成的 `registry.json`。
  - `apps/docs/**`：Vite 文档站，包括预渲染、i18n 和搜索。
  - `scripts/upstream/*`、`scripts/registry/*`、`scripts/parity/*`、`scripts/smoke/*`。
- 依赖版本（2026-11-19 时的 npm 最新版）：vue 3.5.x、motion-v 2.13、@lucide/vue 1.76、shadcn-vue 2.9（`build` 命令可能需要 canary 版，试点时确认）、reka-ui 2.11、tailwindcss 4.3、tw-animate-css 1.4、class-variance-authority 0.7。
- 风险：
  - 工作量：约 7.6 万行，按平均每个组件 650 行估算，主要成本在逐个组件的移植和截图对比，所以试点阶段先把移植规则和对比流程定下来。
  - 上游变化快：v1.0 发布前至少要追平一次。
  - motion-v 的 API 覆盖情况见第 8 节。

## 10. 任务拆分
- [x] T1 仓库骨架：monorepo、catalogs、lint、类型检查、测试，以及 `pnpm check`（FR-1）
- [x] T2 `cn`、4 个 composable 及其单测（FR-3）
- [x] T3 registry 生成、`shadcn-vue build`、依赖校验、`llms.txt`（FR-5）
- [x] T4 文档站 HTML 效果图（首页和组件页，1280×720），等评审通过（FR-6）
- [x] T5 文档站实现：路由、预览和代码标签页、安装命令、侧边栏、暗色模式、预渲染（FR-6）
  - [x] T5a 代码高亮（演示框的代码标签、用法和安装片段），在 T9 有真实源码时接入
  - [ ] T5b 手机宽度下的搜索入口（目前顶栏搜索框在 820px 以下隐藏，目录可以从菜单打开）
- [x] T6 i18n 框架和术语表，从上游 mdx 提取英文文案（FR-7）
- [x] T7 上游同步脚本和 manifest（FR-8）
- [x] T8 一致性对比和 a11y 脚本（FR-9）
- [x] T9 试点 7 个组件（原 6 个加 morph-popover），校准移植规则和对比阈值，必要时回改 FR-2：hold-button（基础）、ai-prompt（shadcn 依赖和 hook）、morphic-navbar（next/link 和 layoutId）、halftone-background（canvas）、smooth-drawer（vaul-vue）、notification-stack（AnimatePresence 和 Reorder 类）（FR-2、FR-9）
  - [x] T9b 可复用的交互对照脚本：把试点里每个子代理都临时写过一遍的“两边执行同样操作、假时钟逐步截图对比”做成 `pnpm parity --steps <脚本>`，批量移植时直接用（FR-9）
- [x] T9a 属性表：用 vue-component-meta 从试点组件提取属性、事件、插槽，接入组件页（FR-6）
- [x] T10 批量移植 buttons（16 个）
- [x] T11 批量移植 texts（10 个）
- [x] T12 批量移植 cards（17 个）
- [x] T13 批量移植 inputs（16 个）
- [x] T14 批量移植 navigation（10 个）、feedback（5 个）、media（5 个）
- [x] T15 批量移植 backgrounds（10 个）
- [x] T16 批量移植 ai（27 个）
- [ ] T17 zh、ja、ko 的组件文案翻译和校对（FR-7）；完成后把 `pnpm check` 里 `i18n:check` 的 `--allow-missing-content` 去掉
- [ ] T18 安装冒烟脚本：在全新项目里安装全部 116 个组件（FR-5）
- [ ] T19 追平上游最新提交（FR-8）
- [x] T20 README、THIRD_PARTY_NOTICES、GitHub Pages 部署（FR-10）
- [ ] T21 对照验收标准自查

每个批量移植任务（T10 到 T16）按 `docs/porting.md` 逐个组件执行，一次一个（用户 2026-11-20 选择顺序进行，不并行）。完成的标准是：组件源码、演示、四语言文案的英文键、一致性对比通过（或者已列入例外清单），以及 manifest 条目。

## 11. 假设与待定
- 已确认的决定：
  - 上游配色对比度不足时修改并记录，而不是保持和上游完全一致（2026-11-19 用户确认）。
- 假设：
  - 以后如果换成自定义域名，GitHub Pages 会把 github.io 地址 301 跳转到新域名，已经配置旧地址的用户仍能安装；但 `components.json` 里的地址最好在文档里提示更新。
  - 本地目录为 `/Users/tu/code/github/kokonut-vue`，GitHub 仓库 `port-shelf/kokonut-vue`（用户已有的移植组织）；用户自己提交代码。
  - registry 的样式目录名用 `kokonut-vue`，不跟 shadcn 的 `new-york` 等风格名挂钩，因为上游只有一种风格。
  - 一致性以上游线上演示页（kokonutui.com）为基准，而不是本地跑上游代码；如果上游页面结构不便于截图，就本地运行上游锁定提交。
  - 不主动联系上游作者；MIT 许可允许移植，等项目上线后再考虑联系。
  - 翻译初稿由 AI 完成，人工只校对 zh；ja 和 ko 依靠术语表和抽查。
- 待定：
  - 是否像 Animate UI 那样提供 `npx skills add` 形式的 AI agent skill（v1.0 之后再定）。

## 变更记录
- 2026-11-19 创建
- 2026-11-19 用户确认，开始开发；T1 完成。FR-1 的运行时依赖改为移植用到时再加入 catalog（`cleanupUnusedCatalogs` 会删掉没人引用的条目），T1 只放工具链依赖。
- 2026-11-19 T2 完成。composable 的参数接受 ref 或 getter（`MaybeRefOrGetter`），对应 React 里每次渲染都重新传值的写法；`useCopyToClipboard` 在作用域销毁时清掉计时器，`navigator.clipboard` 不存在时不再抛错（上游会抛）。
- 2026-11-19 部署改为 GitHub Pages 项目站点 `https://kokonut-vue.github.io/kokonut-vue/`，不再需要单独的域名（原第 11 节的待定项关闭）。
- 2026-11-19 T3 完成。在全新的 Vite + shadcn-vue 项目里实测安装后调整了三处：registry 目录改成按安装位置分（`registry/lib`、`registry/composables`、`registry/components/kokonut-vue`）；组件引用 composable 改为 URL registryDependency；`useAutoResizeTextarea` 改为接收目标元素，FR-2 新增 `useTemplateRef` 规则。依赖改为从 import 推导，不再手写。
- 2026-11-19 T4 效果图评审通过，按推荐定下四件事：做属性表（vue-component-meta 自动提取，属性说明只保留英文）；首页用分类索引代替缩略演示网格；组件名不翻译；首屏安装命令用完整 URL。另外更正：上游有属性表（构建时从源码生成），文档页 126 个里有 10 个是 Pro 付费预览页，不移植，实际组件数仍是 116。
- 2026-11-19 T5 完成。文档站用 vue-router 5 + vite-ssg 预渲染出 473 个页面（根、404，以及 4 种语言 × 首页、安装页、116 个组件页），404 页面挪到 `dist/404.html` 给 GitHub Pages 用。组件目录和英文文案从上游提取到 `apps/docs/content/`（原属 T6，提前做了）。还没移植的组件，组件页显示“还在移植中”并链接到上游 React 版，侧边栏里显示为浅色。未完成并单列为 T5a、T5b：代码高亮、手机宽度下的搜索入口。属性表按计划在 T9a 接入。
- 2026-11-19 T6 完成：`pnpm i18n:check` 和单测、术语表（术语、分类名、三种语言的写法约定）、ja 和 ko 的界面文案（90 条）。日文段落开启按词组断行（`word-break: auto-phrase`）。FR-7 的验收要等 T17 翻译完 116 个组件的描述和关键词。
- 2026-11-19 T7 完成。上游检出放在 `.upstream/kokonutui`（不进 git，`pnpm upstream:fetch` 准备，blobless 克隆）。命令：`upstream:status [ref] [--from ref] [--json]`（按组件、composable、文案、分类归组，已移植的条目用 manifest 的 blob 判断是否需要同步，Pro 预览页标为忽略）、`upstream:diff <名字> [ref]`、`upstream:manifest --check | --sync | --refresh <名字> | --verify`、`upstream:content`（extract-content 改为默认读上游检出，并要求它停在锁定提交）。`pnpm check` 里加了不联网的 `upstream:manifest --check`。
- 2026-11-19 T8 完成。`pnpm parity [slug ...] [--scheme light|dark] [--chrome]`：两边的演示容器（上游 `.preview-surface`、我们的 `.stage`）挪到左上角并固定为 720×400，用 Playwright 假时钟从同一时刻开始、加载后快进到同一时刻暂停，Math.random 换成固定种子；实测上游连续两次截图差异为 0（含 dot-field 背景、particle-button 粒子）。差异改为按“内容区”（两张图非底色像素的外接矩形）计算，而不是整张图：按整张图算时，完全不同的组件也只差约 1%，阈值没有意义。a11y 扫描我们的演示区，`--chrome` 另外整页扫描首页、安装页、组件页；首次扫描发现并修掉了两个 serious 问题：语言按钮的可访问名称不含可见文字，侧边栏当前项的绿色编号对比度不足（浅色主题的 `--code` 从上游的 #15852a 调深到 #127524，`--faint` 从 55% 调到 60%）。Playwright 自带的 Chromium 没下载时自动改用本机 Chrome；CI 里需要先 `pnpm exec playwright install chromium`。1% 阈值等 T9 试点用真实组件校准。
- 2026-11-19 T9 进行中，hold-button 完成：parity 亮色 0.16%、暗色 0.11%；按住完成、提前松手回退、1.8 秒后复位、键盘空格按住都在无头浏览器里验证过。新增 `registry/components/ssr.test.ts`，对每个组件做服务端渲染测试（FR-2）。文档站加入 shadcn-vue 的 neutral 主题变量和 tw-animate-css；shadcn-vue 的基础组件（new-york-v4 的 textarea、dropdown-menu、drawer、button、card）放在 `apps/docs/src/vendor/ui/` 供演示和类型检查用，`@/registry/kokonut-vue/ui/*` 在仓库里指向这里。顺带发现 shadcn-vue 2.9 用 new-york-v4 风格安装时会把 `@/lib/utils` 写成 `"cn"`（CLI 的问题，已在拷贝时改回）。文档站自己的 CSS 变量统一加 `--kv-` 前缀：原来的 `--muted`、`--card` 和 shadcn-vue 的同名变量冲突，导致界面次要文字几乎变白。
- 2026-11-19 ai-prompt 完成（子代理移植，主会话复核）：parity 亮色、暗色都是 0.00%（看过对照图，两边一致）；模型菜单、Effort、提交与停止、ArrowUp 找回、/ 命令、附件（选择、粘贴、拖放）在无头浏览器里验证过。和上游的差异：`onSubmit` 保留为函数属性，`onStop`、`onAttach` 改为 emit，`PromptCommand.icon` 是 Vue 组件。FR-2 补了四条规则（见上）。顺带把 `scripts/upstream/upstream.test.ts` 建模拟仓库的超时调到 60 秒（机器忙时 10 秒会超时）。
- 2026-11-19 morphic-navbar 完成（上游名为 Split Nav）：parity 亮色、暗色都是 0.00%；悬停分开、点击切换、拖动加甩动、键盘方向键和 Home/End、compact 模式滚动折叠都在无头浏览器里和上游对照过。`usePathname` 改为挂载后读 `window.location.pathname`。另外更正：锁定提交里的 morphic-navbar 并没有用 `layoutId`，试点清单里“layoutId”这一项改由后续组件覆盖。
- 2026-11-19 halftone-background 完成：parity 亮色、暗色都是 0.00%；入场扫描、放大镜、空闲时停止 rAF、卸载后无残留循环、减少动态效果都在无头浏览器里验证过。FR-2 补了 canvas 效果和 `$slots.default` 两条规则。试点加入第 7 个组件 morph-popover，用来覆盖 `layoutId` 和 `LayoutGroup`（上游 10 个组件用到它们，而原定试点都没用）。
- 2026-11-19 smooth-drawer 完成：关闭状态 parity 亮色 0.23%、暗色 0.40%；打开状态（peek 和展开）抽屉本身和上游差 0.00% 和 0.02%；Escape、点遮罩、快递选项改总价、Pay 关闭、上拉展开、下拉回到 peek、甩动关闭都在两边对照过。和上游的差异：慢速长距离下拉时 reka 会关闭、上游 vaul 会回到 peek（改不了 reka 内部，记录在案）；打开后焦点进入对话框（上游留在触发按钮上，我们的做法更符合无障碍要求）；`onOpenChange` → `update:open`、`onConfirm` → `confirm` 事件。同时修了文档站环境：body 改为 16px / 1.5，`*` 的边框色默认 `--border`，去掉了会覆盖演示按钮边框色的全局 `button` 重置，界面专用的链接下划线、聚焦样式、kbd 样式只作用于界面容器；组件页预览栏的 `role="tablist"` 里混进了非标签按钮（axe critical），已拆开；整页扫描跳过演示区。
- 2026-11-19 notification-stack 完成：parity 亮色 0.06%、暗色 0.00%（剩下的是时间文字颜色的调整）；悬停展开、“显示全部”、拖动、甩出、回弹、Delete 键和关闭按钮在假时钟下逐步和上游对照过（CSS 过渡不受假时钟控制，只比 rAF 驱动的帧和静止状态）。和上游的差异：时间文字颜色加深以通过对比度检查（上游约 2.5:1）；`icon` 改为 Vue 组件加 `iconClass`，另有 `icon` 作用域插槽；`onDismiss` → `dismiss` 事件。又修了两处文档站环境：`text-wrap: pretty`、日文按词组断行和 `text-rendering` 原来作用于全站，会改变演示里的换行，现在只作用于界面容器；演示区从固定 300px 高改为最小 300px、内边距 32px、随内容撑高（原来会裁掉更高的组件，halftone-background 在页面上也被裁了）。去掉了用不上的 vaul-vue 依赖。
- 2026-11-19 morph-popover 完成，T9 结束。morph-popover：parity 亮色、暗色都是 0.00%；打开、发送、Escape、点外面关闭在假时钟下逐步和上游对照，静止状态 0.00%，动画中途最多差 3.6%（motion-v 的弹簧收尾比 framer-motion 晚约 16–32ms，32–96ms 之间逐帧完全一致）。motion-v 的 `layoutId`、`LayoutGroup`、`AnimatePresence mode="popLayout"` 都能直接用，不需要变通。
  - 试点结论：7 个组件 parity 最大 0.40%（smooth-drawer 暗色），1% 阈值保留，留出抗锯齿余量。例外清单为空；a11y 误报清单 1 条（hold-button）。
  - parity 用 `prefers-reduced-motion: reduce` 截图，用了 `MotionConfig reducedMotion="user"` 的组件在对比时动画是关的，真正的动画效果要靠交互对照另外检查，所以新增 T9b。
  - 试点期间发现并修掉的文档站环境问题（字号行高、边框色、全局按钮重置、链接和聚焦样式、换行规则、演示区高度、CSS 变量撞名）都已经处理，批量移植时不应再出现“为环境给组件打补丁”的情况。
- 2026-11-19 确认 a11y 做法：上游配色对比度不足时改到 WCAG AA 并记进 `registry/a11y-adjustments.json`，由单测保证记录和源码一致。
- 2026-11-19 T9b 完成：`pnpm parity --steps`。步骤 API 见 `scripts/parity/step.ts`（`run` 里可用 hover、click、down、up、drag、key、type；`advance` 推进假时钟，内部按 50ms 切片推进，否则 React 的调度跑不进去会误判；`capture: 'viewport'` 用于 Teleport 到 body 的浮层）。7 个试点组件都写了步骤：108 个 strict 检查点全部通过，最大 0.40%；20 个 info 帧里只有 hold-button 提前松手的回退中途约 1.2%。CSS 过渡不受假时钟控制，只在静止后比较。
- 2026-11-19 T9a 完成：`scripts/registry/meta.ts` 用 vue-component-meta 提取属性、事件（JSDoc 从 TS AST 读，vue-component-meta 读不到 defineEmits 的注释）、插槽，写进提交的 `apps/docs/content/props.json`，`pnpm registry:check` 检查是否最新（多约 2 秒）。组件页在“用法”和“依赖”之间显示属性、事件、插槽三张表，说明保持英文，表头四种语言。只列组件自己声明的属性，类型里的 `| undefined` 去掉，字面量别名展开，超过 6 项的联合类型截断。
- 2026-11-19 T5a 完成：shiki 4.6（JS 正则引擎，只带 vue、ts、json、shell 四种语言），一个用 `--kv-syn-*` 变量的自定义主题，亮暗色跟着 `[data-theme]` 走。用法、registry 配置、手动安装等静态片段在预渲染时就带高亮（`onServerPrefetch`），不开 JS 也有颜色；代码标签里的源码点开时才加载并高亮。首屏 JS 只多 0.8 KB（gzip），高亮器按需加载约 120 KB（gzip）。
- 2026-11-20 开始 T10（按钮，按 `docs/porting.md` 逐个进行）。particle-button、v0-button 完成。期间对齐了三处文档站环境：内置的基础 Button 改用上游文档站自带 button.tsx 的样式（zinc、`h-10`、带偏移的聚焦环，见 `apps/docs/src/vendor/README.md`）；圆角刻度改成上游的（`--radius: 0.5rem`，lg = radius，md、sm 各减 2px、4px，xl 起用 Tailwind 默认）；演示区和浮层里的按钮照上游去掉 outline。对齐后已移植的 9 个组件 parity 全部 ≤ 0.23%。smooth-drawer 的 escape 步骤补了真实时间等待（vaul 在 transitionend 后才还焦点）。
- 2026-11-20 gradient-button、attract-button、command-button 完成。文档站暗色改为 `<html>` 上的 `dark` 类（原来是 `data-theme` 属性），和 shadcn-vue、上游一致：switch-button 这类组件会直接切这个类。主题状态改成全站共享（`useTheme()` 提供 `choice`、`resolved`、`cycle`、`setTheme`），组件演示和顶栏的主题按钮改的是同一份状态，组件自己切了 `dark` 类时状态也会跟上。
- 2026-11-20 按钮类进展：switch-button、slide-text-button、pull-cord、tear-button、bell-button、undo-button、slide-to-confirm 完成，save-button 收尾中。又对齐了一处演示环境：上游演示框在 `.prose` 容器里，继承绝对行高 28px（1.75rem），`.stage` 改为 16px / 1.75rem（body 仍是 1.5，Teleport 的浮层在 .prose 外面，和上游一致）。a11y 调整记录扩展为也记 ARIA 问题（`kind: "aria"`），switch-button 的可访问名称改为和屏幕一致；tear-button、slide-to-confirm 各有对比度调整。新增 `registry/components/empty-slots.test.ts`，验证“传空插槽就不显示”。交互步骤校验会拒绝不认识的字段。
- 2026-11-21 文字类 10 个组件完成并提交（1c8352c）。交互步骤加了 `syncStart`（自动播放、循环的组件：加载期间暂停假时钟，各自推进到 `ready` 为真的那一刻作为共同起点），快进点 SETTLE_AT 放宽到 30 秒，之后再逐帧推进 4 帧让连环 rAF 走完。
- 2026-11-21 卡片类 17 个组件全部完成（新移植 16 个，notification-stack 是试点时做的）。smooth-drawer 补回漏掉的上游 `mb-0!`（抵消宿主页面给对话框加的下边距）。对比工具新增：
  - 步骤文件的 `options` 也作用于静止截图。`repaint: true` 把演示容器隐藏再显示，消掉上游懒加载留下的光栅化状态（card-flip）。`box: { height }` 把 720×400 的容器加高到最多 720，用于更高的演示（bento-grid、card-stack、page-flip 等）；差异数字低不代表装下了，要看 side 图。
  - 有 `syncStart` 的组件，静止截图也在暂停的时钟下挂载、等 500ms 真实时间让上游的 effect 注册完，再按切片推进 3 秒截图（原来不让出事件循环，上游的计时器晚注册，dynamic-text 暗色差 14.66%）。
  - 打开上游页面遇到超时、网络错误、加载超过快进点时最多重试 3 次（上游是线上站点，经常慢）。
  - cart-button 的 `cherries-to-limit` 改成 info：一长串步骤之后上游的限额气泡停在 opacity 0（motion/react 在假时钟下的问题，单独执行正常），气泡已由 `hold-plus-limit` 严格比较，后面加了气泡消失后的 strict 步骤。
- 2026-11-21 又对齐了三处文档站环境：
  - 暗色变体由 `&:where(.dark, .dark *)` 改成 `&:is(.dark, .dark *)`，和上游一样带一个类的优先级，`dark:` 才能压过同属性的 `focus-visible:`（page-flip 的焦点环）。
  - 加上和上游（next/font）一样的 `Geist Fallback`（调过尺寸的本地 Arial），Geist 里没有的符号（▲ 等）不再落到 PingFang（metric-card 整行偏 1px）。
  - 上游全局 `[role="dialog"] { margin-bottom: 20px }` 的镜像规则扩展到直接传送到 body 下的对话框（lightbox-grid 的全屏查看器）。
  - 每次改完都跑了全部组件的静止对比，没有变差的。
- 2026-11-21 卡片类提交（8b9c33c）。
- 2026-11-21 输入类 16 个组件完成（未提交）。对比工具新增：
  - `box` 高度上限从 720 放宽到 960，超过 720 时这个组件的浏览器视口加高到同样高度（seat-map 761px、slot-picker 736px）。
  - 步骤选项 `upstreamCss`：把 a11y-adjustments.json 里记录的对比度调整用同样的颜色套到上游页面上，比较只看有意改动以外的部分。之前对比度修正（整块按钮、会议块换深一档的底色）让好几个组件的步骤要放宽 limit 到 2%–19%，会把别的回归藏起来；改用 `upstreamCss` 后都回到 0.00%–0.01%，仓库里不再有放宽的 limit。
  - a11y 调整记录支持 `largeText`：WCAG 的大字只要 3:1，按最小改动修（amount-pad 56px 的金额，暗色不再多改一档）。
- 2026-11-21 又对齐一处文档站环境：全局的 `scrollbar-width: thin` 只作用于文档站界面，不再进演示区（上游没有这条，它让 location-picker 地图里的 SVG 变成可聚焦的滚动容器）。
- 2026-11-21 已知的工具限制：motion-v 依赖的 motion-dom 14 在 `time.now()` 不变时跳过第二次渲染请求，假时钟下弹簧结束后 `jump()` 回原位的样式可能停在旧值（avatar-picker 拖到半途的转盘；真实时钟下正常）。步骤里把落在静止点上的操作做成 strict、留有残差的做成 info。
- 2026-11-21 输入类提交（2d03766）。
- 2026-11-22 导航类其余 8 个组件完成（toolbar、smooth-tab、profile-dropdown、action-search-bar、marking-menu、scroll-index、status-island、stack-panel；morphic-navbar 和 smooth-drawer 在试点里已完成）。
- 2026-11-22 对齐文档站环境：演示区和 Teleport 到 body 的浮层改用上游的字体列表（Geist、Geist Fallback），中日韩字体只留给文档站界面。Geist 没有的符号（⌘ 等）上游由系统回退字体画（macOS 上是 Lucida Grande），我们之前落到 Hiragino Sans 上（profile-dropdown 的 “⌘,” 偏粗，差 0.04%）。
- 2026-11-22 无障碍规则补充（用户确认）：文字之外的图形也按 WCAG 1.4.11 修到 3:1——认出一个控件或它的状态时它是唯一视觉线索的（只有图标的按钮和菜单项、刻度、拖动把手、子菜单角标、已有的聚焦环、开关的轨道），有文字标签的和纯装饰的不改；只靠底色表示键盘焦点、又不到 3:1 的加 `focus-visible` ring。a11y 调整记录新增 `nonText`（3:1，要写 reason）。之前几类（buttons、texts、cards、inputs）只查过文字，待补查。
- 2026-11-22 对比工具修复：静止截图套上盒子后等一次 ResizeObserver 送达再快进（`resizeDelivered`）。toolbar 之前约每 8 次加载有 1 次截在旧容器尺寸的中心（偏 15–17px，暗色 0.70%），看起来像暗色差异，其实与配色无关。
- 2026-11-22 补查前几类（buttons、texts、cards、inputs，以及试点时的 morphic-navbar、smooth-drawer）的非文字对比度：四组只读审查、统一口径后修改，新增 71 条 `nonText` 记录。大多是聚焦环（亮色 zinc-400 在白底上 2.63 → zinc-500），其余是只有图标的提示、拖动把手、指示标记、seat-map 空座位的边界和 tip-selector 被遮罩裁掉的聚焦环。用户决定：uptime-card 的状态色条和输入框静止边框不改，seat-map 空座位加描边。顺带修了 team-selector SeatAvatar 里此前文字对比度调整时粘连的两个 class（`dark:text-zinc-400dark:outline-zinc-700`，暗色文字色和描边都没生效）。新增 `pnpm contrast` 统一计算对比度。
- 2026-11-22 移植 promise-toast 时发现：motion-v 给每个 motion 元素挂焦点监听，Chrome 因此把动画用的 SVG 元素当成 Tab 停靠点。已移植的组件里 avatar-picker（6 处）、location-picker（2）、save-button、undo-button 的 Tab 会多停在 SVG 上；给所有 motion SVG 元素（10 个组件）加了 `tabindex="-1"`，Tab 顺序和上游逐一核对一致。规则写进 porting.md，键盘步骤以后要断言 `document.activeElement`。
- 2026-11-22 反馈类 5 个组件完成（promise-toast、inline-alert、save-status、empty-state、helpful-rating）。和上游的明显差别都来自对比度修正：empty-state 行里方块的渐变、helpful-rating 选中胶囊的颜色各深一级（白色图标或首字母要过 3:1 / 4.5:1）。已知残差：inline-alert 的文字插值节点数不同（1/64px）、save-status 的 CloudOff 图标版本、empty-state 导入进度条在假时钟下停在 0（真实时间正常）。
- 2026-11-23 媒体类 5 个组件完成（clip-trimmer、synced-transcript、focal-point-picker、photo-straighten、contact-sheet；audio-player-card 是 Pro 预览，没有源码，不在范围内）。T14 完成。和上游的明显差别都来自对比度修正：画在照片上的控件图形（focal-point-picker 的准星、contact-sheet 的红圈和叉）加了半透明或纯黑描边，按截图里取样的照片像素算，保证对任何照片都过 3:1；photo-straighten 的 “Level” 徽章、contact-sheet 的 “Sent to edit” 底色各深一级；photo-straighten 的刻度尺滑块原来的聚焦环被 `mask-image` 裁掉看不见，改到外层。已知残差：clip-trimmer、focal-point-picker 页脚文字插值节点数不同（1/64px，focal-point-picker 已用拆节点实验确认）；photo-straighten 在 ±45° 时旋转照片的边缘 0.01–0.04%（Chrome 光栅化方式不同，两边都加 `will-change: transform` 后为 0.00%）。
- 2026-11-23 背景类 9 个组件完成（dot-field、background-paths、shape-hero、flow-field、topo-background、drape-background、ink-background、caustics-background、rain-glass-background；halftone-background 在试点时已完成）。T15 完成。新定的对比度规则（用户确认）：画布图案上的文字按文字框里最坏的像素算；比笔画还细的图案（1–2px 的点、细线）按平均色算；粗图案持续盖在文字下、任何文字颜色都过不了时，在不达标的模式上给文字加底色同色的光晕。按此复查了 halftone-background，无需改动。由此产生的修正：dot-field、drape-background 说明文字加深，flow-field 演示文字加深（记录可以指向演示文件），caustics-background 暗色、rain-glass-background 亮暗两种模式的文字光晕。只在用户交互后片刻才盖到文字的（shape-hero 拖着的形状、ink-background 搅动的墨）不改。对比工具新增三项：`earlyBox`（挂载时按容器宽度布局的组件，盒子在页面开始解析时就注入）、`alignRandom`（拦掉上游的统计脚本，我们这边补取上游站点模块先取的随机数）、静止截图等挂载后的图片请求完成；`pnpm contrast` 能认 zinc-50。已知残差：两边 rAF 帧格错开不到一帧、上游懒挂载导致 `born` 差约 11ms（ink、caustics，实验确认）；shape-hero 拖动和 ink-background 搅动后的步骤是混沌系统，只记录。
- 2026-11-25 ai 类 26 个组件完成（ai-input-search、ai-loading、ai-text-loading、ai-voice、ai-tool-approval、ai-tool-calls、ai-checkout、ai-connect、ai-send、ai-schedule、ai-attachment、ai-code-run、ai-order-status、ai-handoff、ai-context-meter、ai-citations、ai-diff-review、ai-model-selector、ai-token-alternatives、ai-branches、ai-agent-lanes、ai-inline-edit、ai-message-queue、ai-redact、ai-memory、ai-autocomplete；ai-prompt 在试点时已完成），116 个组件全部移植。T16 完成。和上游的明显差别都来自无障碍修正（27 个组件共 192 条记录）：浅灰文字和占位符加深一级；上游全局 `button { outline: none }` 让很多按钮完全没有键盘焦点指示，或只有约 1.1:1 的底色，补了 2px 聚焦环；聚焦环一律从步骤截图的像素读数，不按类名算。用户决定（2026-11-24）：ai-loading、ai-text-loading 的逐字闪烁波浪，ai-code-run 播放中未执行行的调暗（以及 ai-agent-lanes 未开始车道标签的调暗、流式写入时正在淡入的词）都是播放中的临时状态，按上游保留，axe 用新的 `exclude` 只排除这些元素。ai-message-queue 的拖动排序：起初看起来是 motion-v 的 Reorder 有问题，用户先选了自己实现拖动；随后查明真正原因是上游 `uid()` 生成的 id 和演示初始队列重复（Vue 的 keyed diff 因此出错），修掉后 motion-v 的 Reorder 和上游逐帧一致，用户改选回 Reorder（2026-11-25）。顺带修正的已提交组件：ai-prompt 的聚焦环（亮色 2.16:1、暗色被 `dark:ring-*` 盖住）、page-flip 翻页按钮暗色聚焦环（1.39 → 3.91），两者都是暗色基础色压过 `focus-visible` 颜色的同一个问题（`dark` 变体和 `:focus-visible` 特异性相同且更靠后）；ai-prompt 斜杠菜单的步骤改用键盘（鼠标点击传送到 body 的菜单项会被舞台拦截，偶发失败）。content.test 里“没移植的组件没有 API 元数据”改成检查 116 个都有。对比工具新增四项：`syncStart.staticMs`（静止截图的推进时刻，避开循环切换的瞬间）、步骤的 `fresh`（重新打开演示，覆盖互斥的终点分支）、误报清单的 `exclude`（只排除指定元素，其余规则照常扫）、同步起点的静止截图前先走完有终点的 Web Animations（全量复跑时 ai-tool-calls、ai-diff-review 的上游一侧停在 opacity 0 的进场动画起点，探针确认 finish 后正常；和步骤里的 `finishAnimations` 相同，只多走 50ms 让 motion 写入结束值）。已知残差：React 插值文本拆成多个文本节点（0.01–0.03%，多处用拆节点实验确认）、假时钟下 React 渲染滞后导致的时间读数和播放头（只出现在 info 帧）、ai-branches 静止截图里 `pathLength` 画线未画完（0.02–0.03%，推进时钟后 0.00%）、线上上游偶尔把 ai-inline-edit 的编辑条停在 opacity 0（步骤里只对上游补一次重渲染，静止截图出现时重跑）。
- 2026-11-26 仓库放到用户已有的移植组织 `port-shelf` 下（`port-shelf/kokonut-vue`，公开），不新建 `kokonut-vue` 组织（用户决定）。站点和注册表地址改为 `https://port-shelf.github.io/kokonut-vue/`，项目站点的 `base` 仍是 `/kokonut-vue/`；安装用的命名空间 `@kokonut-vue` 不变。
- 2026-11-26 T20 完成：中英两份 README（开头写明非官方移植、与 Kokonut UI 无隶属关系；注明六个照片演示的图片来自 Unsplash，地址和上游相同，仓库里不含图片）、`THIRD_PARTY_NOTICES.md`（Kokonut UI 和 shadcn-vue 的 MIT 全文、Geist 字体的 OFL、Unsplash 图片）、`.github/workflows/pages.yml`（推送 main 时 `pnpm build` 并用 Pages 官方 actions 部署 `apps/docs/dist`）。仓库 Pages 的来源设为 GitHub Actions，首次部署成功，线上地址 https://port-shelf.github.io/kokonut-vue/ ；FR-10 的线上安装验收通过。
