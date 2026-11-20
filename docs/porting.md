# 移植一个组件

把上游 Kokonut UI 的一个 React 组件移植成 kokonut-vue 的 Vue 3 组件，并验证到可以合并。规则的权威来源是规格 [`docs/specs/2026-11-19-kokonut-vue-port.md`](specs/2026-11-19-kokonut-vue-port.md) 的 FR-2（移植规则）、FR-5（registry）、FR-6（文档站）、FR-9（一致性）；这份文档是按顺序执行的清单，冲突时以规格为准。

## 0. 先读

- 规格的 FR-2 全部条目，以及末尾“变更记录”里各试点组件的经验。
- 已经移植并验证过的组件，挑和要移植的组件最像的一两个照着写：`registry/components/kokonut-vue/*/`、演示 `apps/docs/src/demos/*.vue`、交互步骤 `scripts/parity/steps/*.ts`。
- 上游源码（停在锁定提交上，不要切换）：`.upstream/kokonutui/components/kokonutui/<slug>.tsx`，演示用法在 `.upstream/kokonutui/content/docs/<category>/<slug>.mdx` 的 `<Preview>` 里。分类见 `apps/docs/content/catalog.json`。没有 `.upstream/` 时先运行 `pnpm upstream:fetch`。

## 1. 写组件

- 目录：`registry/components/kokonut-vue/<Name>/`，`<Name>` 是 slug 的 PascalCase（`hold-button` → `HoldButton`）。主文件 `<Name>.vue`，`index.ts` 导出 `{ default as <Name> }`、cva 变体和公开类型；大的默认值放 `defaults.ts`，纯逻辑可以放同目录的 `.ts`。
- `.vue` 开头用一段 HTML 注释写明移植自上游哪个组件（链接、MIT）。
- registry 内部引用只用 `@/registry/kokonut-vue/...`：`lib/utils`（cn）、`ui/<name>`（shadcn-vue 基础组件，仓库里在 `apps/docs/src/vendor/ui/`，只读）、`composables/<useX>`。npm 包只能用根 `package.json` 里 `catalog:runtime` 的包；需要别的包就停下来报告。
- 上游按 `children` 的类型分支（比如纯文字才加渐变）时，在渲染时调用 `useSlots().default?.()` 检查 vnode 类型（Text、Comment、只含文字的 Fragment 算纯文字）。
- 上游先调用 `onClick?.(e)` 再看 `e.defaultPrevented` 时，在 `defineEmits` 里声明 `click`，否则用户的监听会在我们之后才执行。View Transition 回调里的 `flushSync` 换成 `await nextTick()`。
- 用来区分受控和非受控的可选 boolean 属性（如 `checked`），在 `withDefaults` 里写 `default: undefined`，否则 Vue 会把它转成 `false`。受控值加回调写成 `xxxChange` 和 `update:xxx` 两个 emit，`v-model:xxx` 也能用。
- 带清理的 `useEffect` 对应 `watch(源, (值, 旧值, onCleanup) => …)`，读 DOM 时加 `{ flush: 'post' }`。同一个元素既绑 `:style` 又被命令式改样式时，绑定的键和命令式改的键不能重叠。
- 类型是组件的属性（如图标 `LucideIcon`）默认值要写成工厂函数 `() => Archive`，否则 Vue 会把函数默认值当工厂调用。上游用 `useRef` 存“最新回调”的写法在 Vue 里不需要，emit 总是调用当前的监听。
- `withDefaults` 会被提升，默认值里既不能引用 script setup 里的常量，也不能引用里面定义的函数；放到同目录 `.ts` 里导入，或者写成内联表达式。
- 别写以分号开头的语句（`;(expr).method()`），`pnpm lint:fix` 会把它改坏；先赋给一个 `const`。
- 根元素就是原生按钮时直接用属性透传；只有根元素是包装层时才需要下面这条。
- **常被漏掉**：上游任何 ReactNode 属性（`children`、`icon` 等）支持传 `null` 表示不显示时，按规格 FR-2 用对应插槽是否存在（`$slots.default`、`$slots.icon`……）来判断，不用插槽的后备内容：没传插槽显示上游的默认内容，传了（哪怕是空的 `<template #icon />`）就照传入的渲染，空的就什么都不显示。做了这种判断的组件，要在 `registry/components/empty-slots.test.ts` 里加一条测试。
- registry 里的普通 `.ts` 文件，导出的函数都要写返回类型（lint 规则 `ts/explicit-function-return-type`）。
- 根元素是包装层、上游把按钮属性展开到里面的元素上时：`inheritAttrs: false`，把 `$attrs` 绑到里面的元素，`class`、`disabled` 显式声明成属性并写 JSDoc。命令式效果里，会触发重跑的属性在 `setup()` 开头取值，需要实时读取的（如 `disabled`）在处理函数里读 `props.x`。
- 属性名、默认值、上游的英文 JSDoc 保持不变；Vue 化后新出现的属性、事件、插槽也写一句英文 JSDoc（属性表里不能有空说明）。
- 不为文档站的环境往组件里加上游没有的类；对比对不上时先怀疑环境，报告出来。
  - 典型的环境差异：上游文档站自带的 shadcn 基础组件（`.upstream/kokonutui/components/ui/*`）和我们 `apps/docs/src/vendor/ui/` 里的不一样时，改 vendor 让它和上游一致（见 `apps/docs/src/vendor/README.md`，button 已经这样处理）；这属于环境改动，先报告，不要自己改。
  - 也不要在演示里加 class 来抵消环境差异：演示的 class 会最后合并，盖掉组件按状态切换的类（比如错误态的颜色），而且会出现在代码标签里。
- 上游本身有真实的无障碍问题（不是误报，上游同一位置也报）时，按 WCAG AA 做最小调整，记进 `registry/a11y-adjustments.json`：配色对比度写前后对比度；可访问名称这类 ARIA 问题用 `kind: "aria"`，写 axe 规则 id 和原因（格式见 `registry/a11y-adjustments.test.ts`）。不要为这类问题加误报条目。 上游用 `text-<颜色>/<透明度>` 做次要文字时，先算出达到 4.5:1 的最小透明度再改（例：red-600 上的白字只能是不透明白色，4.77:1）。 修可访问名称时要让读出来的话和屏幕上一致（例：switch-button 显示标签时名称是 “Light theme” / “Dark theme”），不要拼出只为过检查的名称；`ours` 要是文件里原样出现的一行。编辑这个 JSON 时只追加或改自己的条目。

## 2. 接到文档站和 registry

1. 演示 `apps/docs/src/demos/<slug>.vue`：照抄 mdx 里 `<Preview>` 的子内容（同样的属性、同样的包裹结构）。
2. 在 `registry/items.ts` 末尾追加条目：`name` 为 slug，`type: 'registry:component'`，`title`、`description` 取自 `apps/docs/content/en/<category>/<slug>.json`，列出全部文件。
3. 依次运行：`pnpm registry:generate`、`pnpm upstream:manifest --sync`、`pnpm registry:meta`。

## 3. 验证

1. `pnpm build`，然后 `pnpm -s parity <slug>`：亮色、暗色的差异都 ≤ 1%，a11y 没有 serious / critical。必须亲自打开 `parity-out/<slug>/{light,dark}-side.png`（上游 | 我们 | 差异）看一眼，确认两边都真的渲染出了组件；0.00% 也可能是两边都没渲染出来。
   - a11y 报错先看上游同一位置是不是也报；确认是误报（有计算依据）才写进 `registry/a11y-false-positives.json`。
   - `registry/parity-exceptions.json` 只在证明无法稳定对比时使用，写明原因。
2. 写交互步骤 `scripts/parity/steps/<slug>.ts`（API 见 `scripts/parity/step.ts`，照已有步骤文件写）：覆盖组件的主要交互，静止状态用 `strict`，动画中途用 `info`；浮层 Teleport 到 body 的用 `capture: 'viewport'`；选择器限定在 `root` 里。然后 `pnpm -s parity --steps <slug>`，strict 步骤全部通过。
   - 假时钟只管 JS 计时器和 rAF，CSS 过渡走真实时间（比如按键时键帽下沉的 transition）。推进假时钟之后如果还有 CSS 过渡在播，strict 步骤要在 `run` 末尾再等一段真实时间（几百毫秒），别截到过渡中途。上游依赖 `transitionend` 的行为（比如 vaul 关闭后才还焦点）要在 `run` 里额外 `await page.waitForTimeout(…)` 等真实时间，否则两边截到的是不同阶段。
   - 进出场动画（motion 的 AnimatePresence、initial/exit）之后的 strict 步骤，在 `run` 末尾调用 `finishAnimations(page)`（`step.ts`）：Web Animations 在假时钟下不会自己走完，上游 motion/react 又要在结束回调里才写最终值，不这样做两边会截到不同状态。按钮名有包含关系时用 `{ name: 'Save', exact: true }`。步骤文件要过 `style/max-statements-per-line`，多条语句写成辅助函数。
   - 推进假时钟一律用 `advanceClock`（50ms 切片），不要直接 `page.clock.runFor`，否则上游 React 的渲染插不进去。按住连发的步骤，松开前要推进到最后一次触发之后足够久（如 900ms），让两边的滚动和提示都播完。
   - 拖动类组件注意速度阈值：10 帧 × 16ms 拖 150px 约 940px/s，会被当成甩动直接提交；要测“提前松手回弹”就放慢（如 40ms 一帧）。
   - 根元素是链接的组件，步骤里用 `getByRole('link')`；松开鼠标前先把指针移出元素，否则会点到链接跳走，两边就对不上了。
   - 步骤字段只有 name、run、advance、capture、check、limit；写错会直接报错。
3. `pnpm lint:fix`，再 `pnpm check`，必须通过。
4. ESLint 的 `regexp/no-unused-capturing-group` 不接受 `(,|\/)` 这类分组，用字符类 `[,/]`。这个环境里 `sed -i` 不可用，改文件用编辑工具。
5. `pnpm lint:fix` 和 `pnpm build` 不要同时跑（lint 会撞上构建的临时目录）。
6. 不留临时文件、不留后台进程；不提交；不改上面没提到的文件（文档站界面、脚本、vendor、规格、依赖）——需要改就停下来报告。

## 4. 汇报

- 新增和修改的文件。
- parity 数字（亮色 / 暗色）、交互步骤结果（strict 全过、info 帧的数字）、a11y 结果，以及新增的误报、例外、对比度调整条目和理由。
- 和上游的每一处差异（API 或行为）及原因。
- 遇到的坑，以及建议补进 FR-2 的规则。
- `pnpm check` 的最终结果。
