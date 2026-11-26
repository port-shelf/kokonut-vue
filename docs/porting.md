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
- 上游先调用 `onClick?.(e)` 再看 `e.defaultPrevented` 时，在 `defineEmits` 里声明 `click`，否则用户的监听会在我们之后才执行。View Transition 回调里的 `flushSync` 换成 `await nextTick()`。其他地方的 `flushSync(() => setState(…)); next()` 也一样写成 `state = …; await nextTick(); next()`：`nextTick` 在 post 队列之后才继续，新挂载子组件的 `onMounted` 和 post watch 都已跑完，和 React 在提交里跑 layout effect 的顺序一致，不加帧（例：stack-panel 的 push / pop）。
- 上游必填的属性（数组、对象、字符串）给默认值：`ssr.test.ts` 不传属性渲染每个组件，必填属性会让它崩（例：status-island 的 `tasks`、stack-panel 的 `pages`）。
- React 里两个兄弟分支最后用了同一个 `key` 时会复用元素；motion-v 组件被这样复用时 class、`aria-hidden`、`inert` 不会更新。按角色给 key 加不同前缀（例：stack-panel 的 `under-…`）。`useAnimate` 的 scope 用函数 ref 绑定，直接 `:ref="scope"` 在 vue-tsc 下类型报错。
- 带悬停、聚焦、选中底色的行，文字和图形的对比度都要在这些底色上算（zinc-100 / zinc-800），只在静止底色上算会漏（例：stack-panel 的说明文字、红色的 Sign out）。只靠底色变化表示键盘焦点、对比度又不到 3:1 的，加一个 `focus-visible` 的 ring。
- 用来区分受控和非受控的可选 boolean 属性（如 `checked`），在 `withDefaults` 里写 `default: undefined`，否则 Vue 会把它转成 `false`。受控值加回调写成 `xxxChange` 和 `update:xxx` 两个 emit，`v-model:xxx` 也能用。
- 上游“传了回调才显示按钮”（如 `onRetry && <button>`）：写成函数属性 `onRetry?: () => void`，用的人写 `@retry` 也会填进这个属性；emit 没法知道有没有监听（例：currency-transfer）。
- React 里聚焦的元素被卸载时 `onBlur` 不会触发，Vue 直接挂在元素上的 `@blur` 会触发：依赖焦点状态的组件两边会不同（上游会卡在旧的焦点状态，不要照抄这个 bug，步骤里先让它失焦）。React 受控输入在状态没变时会把输入框的值改回去，Vue 只在状态变了才更新：要在 `nextTick` 后手动把 DOM 的值设回去（例：card-field）。
- `flush: 'post'` 的 watch 比子组件 `motion` 元素的 `mounted` 早：在里面对刚挂载的 motion 元素绑定的 MotionValue 调 `jump()`，值会被挂载时的旧值盖掉（React 的 layout effect 在 ref 挂上之后才跑）。这种 watch 开头先 `await nextTick()`，不加帧也不加定时器（例：profile-dropdown 键盘打开时菜单停在透明）。
- React 会给数字样式值自动加 `px`，Vue 不会：`:style` 里的 left、top、width、height、margin 写成 `` `${n}px` ``（例：marking-menu）。
- 用 `<output aria-live>` 做朗读区时，`vue-a11y/form-control-has-label` 会把它当表单控件报错，在它上一行加 `<!-- eslint-disable-next-line vue-a11y/form-control-has-label -->`。
- 根元素 `role="slider"` 之类、`tabindex` 是表达式（如 `readOnly ? -1 : 0`）时，`vue-a11y/interactive-supports-focus` 会误报，在上一行加 `<!-- eslint-disable-next-line vue-a11y/interactive-supports-focus -->`（例：liquid-gauge）。
- `role="img"` 的画布上挂指针事件时，加 `<!-- eslint-disable-next-line vue-a11y/no-static-element-interactions -->`。只为吞掉点击的 `@click.capture` 容器（上游 `onClickCapture` 带 biome ignore）同时关掉 `vue-a11y/click-events-have-key-events`（例：smooth-tab）。上游 `a > b !== c > d` 这类混合运算要手动加括号（`style/no-mixed-operators`，`lint:fix` 修不了）。
- 上游 `ReactNode[]` 类型的页面、幻灯片数组写成 `Component | VNode | string | null` 的数组，用一个函数式组件渲染；同一个 VNode 可能同时出现在两处（比如翻页的两层），渲染时要 `cloneVNode`（例：page-flip 的 `PageContent.ts`）。
- 修对比度时，文字带 `opacity-*` 而背景是有色填充：按文字色和填充色混合后的颜色算对比度，不是按页面背景（例：page-flip 封面的 opacity-60 → 70）。
- 修灰色文字对比度时，也要算在悬停、聚焦、选中的底色（常见 zinc-100）上：zinc-500 在 zinc-100 上只有 4.40:1。只写动作的 `aria-label`（如 “Show only Plans”）会触发 `label-content-name-mismatch`：名字先写可见文字再写动作，相邻的文字 span 之间留空格（例：metric-card、card-stack）。`;(x as T).method()` 这种行首分号的写法会被 `lint:fix` 弄坏，先赋值给 `const`。
- 常见的不达标颜色（小字）：白底上的 `text-amber-600`（3.19）、`text-emerald-600`（3.77）改成 700；`text-zinc-400 dark:text-zinc-500` 改成 `text-zinc-500 dark:text-zinc-400`。axe 没报但按同样算法不达标的同类文字一并改，都记进 a11y-adjustments.json（例：uptime-card）。`inert` 绑成 `true | undefined`，不要绑 `false`。
- 只在交互后才出现的状态（变化后的橙色值、展开的日志……）axe 静止扫描看不到，要自己按颜色算；不达标就改，哪怕会让步骤的差异上升，不要为了步骤数字好看而留着。“大字”是 24px 以上，或 18.66px 以上且 font-weight ≥ 700；semibold（600）的 16–20px 不算（例：boarding-pass 的 orange-600 → 700）。每条记录只写一个 `file`，`contrast` 亮暗都要写。`aria-hidden` 的可见文字（刻度标签等）axe 也看不到，同样要手算。SVG 里的文字（`fill-zinc-400` 的刻度标签）也算（例：liquid-slider）。
- 大字只要 3:1：按最小改动修，达标就停（例：amount-pad 56px 的金额，亮色 zinc-400 → 500，暗色 zinc-500 在 zinc-950 上 4.12 已够，不再改浅）。记录里写 `"largeText": true`，并在 `reason` 里写字号。文字之外的图形（WCAG 1.4.11，3:1）也要修，项目定的规则（2026-11-21 用户确认）：认出一个控件或它的状态时，这个图形是唯一的视觉线索的，就修——只有图标的按钮和菜单项、刻度和指示标记、拖动把手、表示有子菜单的角标、已有的聚焦环；控件边上有文字标签、或旁边有文字说同一件事的（进度环旁边的百分比），以及纯装饰的，不用改。和相邻颜色（底色、它所在的控件）都要算。按最小改动修：能只加强边框或 ring 就不改填充。半透明底（`bg-black/[0.04]` 叠在白底上）上的文字 axe 常常漏报，要按层算（`pnpm contrast zinc-500 black/4 white`，zinc-500 只有 4.42，例：ai-checkout）。对比度一律用 `pnpm contrast <前景> <背景> [<更下层背景> ...]` 算（色相写 `none` 的颜色如 zinc-50 也能认）（Tailwind 色名、`#hex`、`oklch()`，可带 `/透明度`，半透明层按浏览器的方式叠加），记录里的数值才一致。记录里写 `"nonText": true`，在 `reason` 里写是什么图形、为什么是唯一线索（例：marking-menu 环上的图标、scroll-index 的刻度和聚焦环）。补查前几类时定下的边界（2026-11-22，用户确认后三条）：输入框静止时的浅边框不改（有可见标签和占位文字），只修它已有的聚焦边框；数据图形不改（uptime-card 每天的状态色条，悬停或聚焦时有文字）；没有文字的可点格子要修边界（seat-map 的空座位加 zinc-500 内描边）。另外：分段切换里选中的白色胶囊不改（文字颜色也在变，和 smooth-tab 一致）；去掉 outline 的无边框文本框不另加 ring（聚焦时有文字光标）；不是控件的状态标记不改（currency-transfer 的步骤圈）。代替品牌标志的字母头像（品牌色底上的白色首字母，`aria-hidden`，旁边有来源名）按标志处理（WCAG 对标志文字不要求对比度），不改、不记录（例：ai-input-search 的来源头像）。文字上掠过的波浪、闪光动画，每个字只在波经过时短暂变淡、其余字保持原色的，按最淡时刻不达标也不改、不记录（2026-11-24 用户确认，例：ai-loading、ai-text-loading 的 `kokonut-ai-wave` 最低 0.3 透明度），在汇报里写出最淡时刻的数值；文字静止时的颜色照常要达标。同理（2026-11-24 用户确认），演示播放时“还没执行到”的内容整体变淡、播放到时恢复原色的进度状态，也按上游不改、不记录（例：ai-code-run 未运行的代码行 `opacity-55`，带语法色时最低 2.4:1）；步骤里的定位不要依赖会被对比度修正改掉的类。静止对比的 axe 扫描在真实时间里跑，正好扫到这类进度状态时，在 `registry/a11y-false-positives.json` 里用 `exclude` 只排除那些元素（`"rules": []`），不要跳过整个组件的 `color-contrast`。画在照片上的控件图形（准星、把手），对比度先在截图里取它下面的照片像素算；不达标就加半透明黑描边（`shadow-[0_0_0_1px_rgb(0_0_0/0.5)]`，白色图形对任何照片都有 3.98:1），这样比度不再依赖照片（例：focal-point-picker）。画布背景（点阵、网格、流线等动画图案）上的文字，按文字框里最坏的像素算（2026-11-23 用户确认）：隐藏文字，在静止、空闲漂移和各种交互之后的截图里取文字框内的底色像素，用最深（亮色）或最亮（暗色）的那个算对比度，不是只看页面底色；axe 看不到画布像素。画布本身是 `aria-hidden` 装饰，不算非文字对比度（例：dot-field 说明文字 zinc-500 → zinc-800、暗色 zinc-400 → zinc-100）。例外（同日用户确认）：比文字笔画还细的图案（如 halftone-background 文字下 1–2px 的实心小点）按文字框内的平均色算，因为单个像素取最坏值时任何一种文字颜色都过不了；1–1.5px 的细线也算细图案（例：background-paths，最坏像素时暗色任何文字颜色都过不了）。比笔画粗的点、线仍按最坏像素算。记录里写明用的是平均色还是最坏像素、图案多大。粗图案持续（不只是交互后片刻）盖在文字下、任何一种文字颜色都过不了时（2026-11-23 用户确认，例：caustics-background 暗色），给文字加底色同色的柔和光晕（`text-shadow`，只加在不达标的模式上），按光晕后笔画周围的最坏像素算，取能过且留余量的最小强度，记录并用 `upstreamCss` 抵消。照片上的文字徽章，除了取样还要算底层是纯白和纯黑两种最坏情况，填充色本身可能就不够（例：photo-straighten 的 `bg-emerald-600/90` 改成 `emerald-700/95`）。带 `mask-image` 的元素自己的聚焦环被遮罩裁掉，axe 也查不出来：这类元素一律看截图像素确认环在不在，环挪到没有遮罩的外层用 `has-[:focus-visible]:ring-*`，上游用 `:has(...)::after` 在同一位置画出同样的环来抵消。聚焦变体会盖过普通 ring 类（上游亮色裁剪按钮 Tab 时是 zinc-400 而不是选中的 zinc-900）：先取实际像素，再决定改哪个颜色。反过来，暗色的基础颜色会盖过聚焦颜色：`dark:` 是 `&:is(.dark, .dark *)`，和 `:focus-visible`、`:has(:focus-visible)` 同权重，又排在后面，所以 `focus-visible:ring-red-500 dark:ring-red-400/20` 在暗色下聚焦时仍是 red-400/20（ai-tool-approval 的按住按钮 1.34:1，上游一样）。有 `dark:ring-*`、`dark:border-*`、`dark:outline-*` 颜色的元素，聚焦颜色要另写 `dark:focus-visible:…`；对比度一律从聚焦步骤截图的实际像素读，不要从类名推。有填充底色的按钮，聚焦环贴着填充色时，环和填充色的对比也要算（例：synced-transcript 暗色的 “Back to now”，zinc-400 环贴 zinc-100 只有 2.39，两种模式都用 zinc-500）。`aria-label` 复述可见文字时字符要一致（可见是 “1×” 就不能写字母 x，axe 报 `label-content-name-mismatch`），记成 `aria` 类修正。带 `mask-image` 的元素上的外扩 ring 会被裁掉、根本看不见，ring 要放到没有遮罩的外层（例：tip-selector）。对比度修正带来的差异不要用 `limit` 放宽：在步骤文件的 `options` 里写 `upstreamCss`，把 a11y-adjustments.json 里记录的每一处改动用同样的颜色套到上游上（选择器从 `.preview-surface` 出发，亮暗分别用 `html:not(.dark)` / `html.dark` 限定，选择器要具体到只命中改过的元素，颜色抄 Tailwind 调色板的 oklch 值，见 `node_modules/.pnpm/tailwindcss@4*/node_modules/tailwindcss/theme.css`）。这样比较只看有意改动以外的部分，差异应当回到接近 0（例：slot-picker，从最多 7.6% 回到 0.01%）。被覆盖的颜色有 `hover:` 变体时，选择器加 `:not(:hover)`，否则悬停那一帧两边不一样；`::placeholder` 也能这样覆盖。`limit` 只留给没法这样消掉、又有记录原因的情况。
- 把函数 ref 作为属性传给子组件、子组件用 `:ref` 绑定时，属性类型写 `(node: unknown) => void`，在父组件里再转成具体元素类型；写成 `HTMLSpanElement | null` 会过不了类型检查（Vue 传的是 `Element | ComponentPublicInstance | null`）。
- 上游 `satisfies Variants` 加 `as const` 的变体对象里，关键帧数组在 vue-tsc 下是只读元组，和 motion-v 的 `Variants` 类型对不上：关键帧数组写 `as number[]`（例：team-selector）。含 `(custom) => …` 函数的变体对象不要标注 `Variants` 类型，写成普通对象字面量（例：detent-dial）。三次贝塞尔缓动常量要标成 `[number, number, number, number]`，写 `as const` 或 `number[]` 在 vue-tsc 下和 motion-v 的 `Easing` 对不上（`animate()` 的选项和 `:transition` 都是，例：toolbar）。
- `<motion.svg>` 上的 `viewBox` 要写驼峰 `:viewBox`，写成 `:view-box` 会被当成 kebab 属性，SVG 不缩放（例：location-picker）。`computed` 要定义在用到它的函数前面（`ts/no-use-before-define`）。
- 同一组件里多个 `flush: 'post'` 的 watch 按注册顺序执行：上游 `useLayoutEffect` 对应的先注册，`useEffect` 对应的后注册，顺序才和 React 一致（例：synced-transcript）。`memo` 子组件拆成内部 `.vue`，传稳定的数组和常量属性，只让变化的那一块重新渲染。插值后面紧跟的空格会被模板编译器去掉，要保留就写进插值里：``{{ `${word} ` }}``。
- 带清理的 `useEffect` 对应 `watch(源, (值, 旧值, onCleanup) => …)`，读 DOM 时加 `{ flush: 'post' }`。同一个元素既绑 `:style` 又被命令式改样式时，绑定的键和命令式改的键不能重叠：Vue 每次重新渲染都会把绑定的键写回去，盖掉命令式写的值；实在要绑，就让会引起重新渲染的属性也重启效果（例：swoosh-text 的 `accent`）。命令式循环会写的键（`transform`、`zIndex`……）一律不要用 `:style` 绑初始值，哪怕绑的是不变的对象：父组件任何一次重新渲染（比如关掉详情框）都会把它们写回初始值。初始姿态用局部指令写：`mounted` 里写一次，`getSSRProps` 给服务端渲染同样的内联样式（例：card-stack 的 `v-initial-pose`）。同样适用于 `v-for` 生成的每一项（例：uptime-card 的 `flex-grow`）和 rAF 每帧改写的 SVG 属性（例：spending-ring 的 `transform`，不要绑 `:transform`）。返回清理函数的 rAF 模拟写成 `setup(el, opts) => cleanup`，用 `onMounted` 启动，再用 `flush: 'post'` 的 `watch` 盯同样的依赖重启；可以拆出内部子组件缩小重新渲染的范围。效果里的异步回调（如 `document.fonts.ready.then`）用清理时置位的 `disposed` 标记挡住，卸载后不再执行。
- 类型是组件的属性（如图标 `LucideIcon`）默认值要写成工厂函数 `() => Archive`，否则 Vue 会把函数默认值当工厂调用。上游用 `useRef` 存“最新回调”的写法在 Vue 里不需要，emit 总是调用当前的监听。
- `withDefaults` 会被提升，默认值里既不能引用 script setup 里的常量，也不能引用里面定义的函数；放到同目录 `.ts` 里导入，或者写成内联表达式。
- 别写以分号开头的语句（`;(expr).method()`），`pnpm lint:fix` 会把它改坏；先赋给一个 `const`。
- Tailwind 的 `animate-[名字_…]` 需要的 `@keyframes` 放在 SFC 的非 scoped `<style>` 块里，名字和上游一样；不要在模板里渲染 `<style>` 元素。
- `whitespace-pre` 的容器里，Vue 的空白压缩会在 `v-if` 片段和插值旁边多出或少掉字符：文字、光标、`v-if` 片段紧挨着写，中间不留空白，HTML 注释挪到这一段外面。
- React 在渲染时根据属性派生状态（`if (prev !== prop) setState(…)`）对应 Vue 里对该属性的 `watch`（默认 pre flush），保证新值不会先以旧状态画出来。
- 上游的 `children: string` 要拆成字或词来排版时，用默认插槽，从插槽 vnode 里取出纯文字并 `trim()`：JSX 会去掉首尾空白，Vue 模板不会，多出的空词会让整行偏移（例：shadow-text）。
- 拆出的内部子组件要替代上游通过 `cn` 覆盖默认类的 `className`（例：split-flap-text 的 `tileClassName`）时，给子组件声明 `class` 属性并用 `cn` 合并；属性透传只会把类拼起来，冲突的类不会被覆盖。
- 上游默认导出的名字和 slug 不同时（例：liquid-glass-card 默认导出 `NowPlaying`，marker-text 默认导出演示），`<Name>.vue` 仍然是和 slug 同名的组件（属性表描述它），默认导出另写一个 `.vue`，演示用默认导出；上游的别名导出（如 `NowPlaying as NotificationCenter`）照样在 `index.ts` 里导出。
- React 里同一段内容在两个分支里套不同外壳时，用一个根元素加 `<component :is>`，没有外壳的分支用一个只渲染插槽的函数式组件，不要复制模板。
- 上游用辅助函数画的 JSX 插画（场景、图标组合）改成 `.ts` 里的数据（形状列表），模板里用 `<component :is>` 渲染，路径数据原样照抄（例：carousel-cards 的 `scenes.ts`）。上游内联的 `<style href precedence>` 改成单文件组件里不带 scoped 的 `<style>`，关键帧名不变。
- 上游类名里带 `!` 的工具类（如 `mb-0!`）和旁边说明“为什么”的注释都要照抄：它们通常是在对抗宿主页面的全局样式（smooth-drawer 的 `mb-0!` 抵消上游文档站给所有 `[role="dialog"]` 加的下边距），漏掉了在别的页面环境里才会露出来。
- 命令式的滚动、拖动引擎写成不依赖框架的函数 `create…(元素…) => dispose`，`onMounted` 里创建、`onBeforeUnmount` 里释放，物理和计时照抄上游（例：carousel-cards 的 `momentum.ts`）。
- 上游 `motion[tag]` 这种动态标签写成 `<Motion :as="tag">`。几个兄弟组件共享的逐行 DOM 句柄放在普通 `Map` 里，用函数 ref 登记。
- 根元素就是原生按钮时直接用属性透传；只有根元素是包装层时才需要下面这条。
- **常被漏掉**：上游任何 ReactNode 属性（`children`、`icon` 等）支持传 `null` 表示不显示时，按规格 FR-2 用对应插槽是否存在（`$slots.default`、`$slots.icon`……）来判断，不用插槽的后备内容：没传插槽显示上游的默认内容，传了（哪怕是空的 `<template #icon />`）就照传入的渲染，空的就什么都不显示。做了这种判断的组件，要在 `registry/components/empty-slots.test.ts` 里加一条测试。
- registry 里的普通 `.ts` 文件，导出的函数都要写返回类型（lint 规则 `ts/explicit-function-return-type`）。
- 根元素是包装层、上游把按钮属性展开到里面的元素上时：`inheritAttrs: false`，把 `$attrs` 绑到里面的元素，`class`、`disabled` 显式声明成属性并写 JSDoc。命令式效果里，会触发重跑的属性在 `setup()` 开头取值，需要实时读取的（如 `disabled`）在处理函数里读 `props.x`。
- 属性名、默认值、上游的英文 JSDoc 保持不变；Vue 化后新出现的属性、事件、插槽也写一句英文 JSDoc（属性表里不能有空说明）。
- 不为文档站的环境往组件里加上游没有的类；对比对不上时先怀疑环境，报告出来。
  - 典型的环境差异：上游文档站自带的 shadcn 基础组件（`.upstream/kokonutui/components/ui/*`）和我们 `apps/docs/src/vendor/ui/` 里的不一样时，改 vendor 让它和上游一致（见 `apps/docs/src/vendor/README.md`，button 已经这样处理）；这属于环境改动，先报告，不要自己改。
  - 同理，不为对比工具改组件的时序（例：上游“隔两帧再开始过渡”就保持两层 `requestAnimationFrame`，不要换成 `nextTick` + 强制重排）。对比工具截不到正确状态时报告出来，修工具。
  - 模板里的 SVG 属性：`maskUnits` 这类本身是驼峰的属性照写驼峰，`stroke-dasharray`、`fill-opacity` 这类写短横线。
  - 也不要在演示里加 class 来抵消环境差异：演示的 class 会最后合并，盖掉组件按状态切换的类（比如错误态的颜色），而且会出现在代码标签里。
- 上游本身有真实的无障碍问题（不是误报，上游同一位置也报）时，按 WCAG AA 做最小调整，记进 `registry/a11y-adjustments.json`：配色对比度写前后对比度；可访问名称这类 ARIA 问题用 `kind: "aria"`，写 axe 规则 id 和原因（格式见 `registry/a11y-adjustments.test.ts`）。不要为这类问题加误报条目。 上游用 `text-<颜色>/<透明度>` 做次要文字时，先算出达到 4.5:1 的最小透明度再改（例：red-600 上的白字只能是不透明白色，4.77:1）。 修可访问名称时要让读出来的话和屏幕上一致（例：switch-button 显示标签时名称是 “Light theme” / “Dark theme”），不要拼出只为过检查的名称；`ours` 要是文件里原样出现的一行。编辑这个 JSON 时只追加或改自己的条目。
- motion-v 的几个坑（promise-toast 发现）：
  - 带 `drag` 或 `layout` 的 motion 元素，如果由 `animate` 保持一个非零的位移或缩放，树里任何 motion 元素重新渲染时，投影会把它的 transform 重置成 `none`，没有东西写回去（例：堆叠的 toast 状态一变就全叠到最前面那张上）。用 `transformTemplate`：`generated` 为空时返回当前姿态，静止时返回 `none`。状态切换后检查这类元素的内联 `style.transform`。
  - motion-v 给每个 motion 元素挂 `focus`/`blur` 监听，Chrome 会把带焦点监听的 SVG 元素当成 Tab 停靠点。`motion.svg`/`motion.path`/`motion.circle` 这类 SVG 元素加 `tabindex="-1"`，否则 Tab 会多停几下。
  - `AnimatePresence` 里，离开的元素用的是它最后一次渲染时的 exit：如果 exit 依赖于和移除同一刻设置的状态（例：滑走的方向），先设状态、`await nextTick()`，再移除（和 flushSync 的对应规则一样）。
- empty-state 发现的几条：
  - 给 `v-if` 刚出现的输入框聚焦、全选，用 `onMounted` 加不带 `immediate` 的 post watch；`immediate` + `flush: 'post'` 会在输入框挂载前就跑。
  - 给带 `hover:text-*` 的元素加 `dark:text-*` 时，要同时加 `dark:hover:text-*`，否则暗色下悬停色被盖掉。
  - 有入场错开动画的组件，第一个步骤也要 settle。
  - 文档站的 `::selection` 是绿色，演示里也一样（Chrome 的高亮继承，排除不掉）；比较选中文字的步骤在 `upstreamCss` 里把上游的选中色对齐过来。
  - motion-v 把 `scaleX` 这类动画交给 WAAPI，假时钟跳过去后它的 `currentTime` 会停在负值，截图里进度条是空的；真实时钟下正常（在真实时间里采样宽度确认），这一行的差异写进汇报，不改组件。
- 键盘步骤要断言 `document.activeElement`（两边一致）：多出来的 Tab 停靠点或焦点落点不同，在截图上往往只差一个 ring，1% 的阈值看不出来。

## 2. 接到文档站和 registry

1. 演示 `apps/docs/src/demos/<slug>.vue`：照抄 mdx 里 `<Preview>` 的子内容（同样的属性、同样的包裹结构）。
2. 在 `registry/items.ts` 末尾追加条目：`name` 为 slug，`type: 'registry:component'`，`title`、`description` 取自 `apps/docs/content/en/<category>/<slug>.json`，列出全部文件。
3. 依次运行：`pnpm registry:generate`、`pnpm upstream:manifest --sync`、`pnpm registry:meta`。

## 3. 验证

1. `pnpm build`，然后 `pnpm -s parity <slug>`：亮色、暗色的差异都 ≤ 1%，a11y 没有 serious / critical。必须亲自打开 `parity-out/<slug>/{light,dark}-side.png`（上游 | 我们 | 差异）看一眼，确认两边都真的渲染出了组件；0.00% 也可能是两边都没渲染出来。
   - a11y 报错先看上游同一位置是不是也报；确认是误报（有计算依据）才写进 `registry/a11y-false-positives.json`。
   - `registry/parity-exceptions.json` 只在证明无法稳定对比时使用，写明原因。典型情况：静止状态里就有按 `Math.random` 和时间生成的图案（例：spoiler-text 的斑点）。上游是线上页面，生成图案之前消耗的随机数个数和我们不同，固定种子也对不上；先确认差异像素全部落在随机图案里，再写例外，交互步骤里随机层消失后的状态仍用 strict。
   - 行内元素的插槽文字：`pnpm lint:fix` 会把很长的 `<X>文字</X>` 拆成多行，Vue 会把多出的空白渲染成真实的空格。这种文字用插值（`{{ TEXT }}`）写。步骤里点击跨两行的行内元素时，点第一行矩形里的点，不要点包围盒中心。
2. 写交互步骤 `scripts/parity/steps/<slug>.ts`（API 见 `scripts/parity/step.ts`，照已有步骤文件写）：覆盖组件的主要交互，静止状态用 `strict`，动画中途用 `info`；浮层 Teleport 到 body 的用 `capture: 'viewport'`；选择器限定在 `root` 里。然后 `pnpm -s parity --steps <slug>`，strict 步骤全部通过。
   - 假时钟只管 JS 计时器和 rAF，CSS 过渡走真实时间（比如按键时键帽下沉的 transition）。推进假时钟之后如果还有 CSS 过渡在播，strict 步骤要在 `run` 末尾再等一段真实时间（几百毫秒），别截到过渡中途。上游依赖 `transitionend` 的行为（比如 vaul 关闭后才还焦点）要在 `run` 里额外 `await page.waitForTimeout(…)` 等真实时间，否则两边截到的是不同阶段。
   - 进出场动画（motion 的 AnimatePresence、initial/exit）之后的 strict 步骤，在 `run` 末尾调用 `finishAnimations(page)`（`step.ts`）：Web Animations 在假时钟下不会自己走完，上游 motion/react 又要在结束回调里才写最终值，不这样做两边会截到不同状态。按钮名有包含关系时用 `{ name: 'Save', exact: true }`。步骤文件要过 `style/max-statements-per-line`，多条语句写成辅助函数。
   - 推进假时钟一律用 `advanceClock`（50ms 切片），不要直接 `page.clock.runFor`，否则上游 React 的渲染插不进去。按住连发的步骤，松开前要推进到最后一次触发之后足够久（如 900ms），让两边的滚动和提示都播完。
   - 自动播放或循环的组件，启动时间取决于各自页面的真实加载时间，快进之后两边会停在循环的不同位置。在步骤文件里 `export const options = defineStepOptions({ syncStart: { ready } })`：页面加载期间假时钟暂停，之后每边以 50ms 切片推进直到 `ready(ctx)` 为真，这一刻是两边共同的起点。`ready` 用组件自己的状态做标记（例：type-writer 打出第一个字），不要用“页面加载完”。依赖 `Date.now()` 的组件（相对时间）也用 `syncStart`，以水合完成为起点：上游看元素上有没有 `__reactFiber*` 属性，我们看 `Symbol(_vei)`（`__vueParentComponent` 只在开发构建里有，例：save-status）。 `ready` 里只用不会等待的判断（`locator.count()`、`:text-is()` 过滤），不要用 `textContent()` 这类会等元素出现的调用：时钟暂停时上游的演示还没渲染，它会卡 30 秒后报错。 标记最好选第一次状态变化之后才出现的东西（例：glitch-text 的旧文字层），这样上游还没水合的页面不会被误判为已就绪。画布组件没有 DOM 状态可看，可以用 ResizeObserver 写上的 `canvas[width]` 属性做标记（例：activity-terrain 的进场动画由 IntersectionObserver 触发）。注意：截图会把 Web Animations 直接跳到终点，靠它做的爆闪、抖动只能比较落定后的状态。
   - 步骤里要聚焦演示里的按钮时，用定位器 `waitFor()` 后 `.focus()`，不要从 body 按 Tab：文档站的导航在演示前面，Tab 会落到导航上，接着按 Enter 会把页面导航走（例：receipt-printer）。释放速度用真实 `event.timeStamp` 算的甩动只能用 info，慢拖、键盘操作可以 strict。
   - 远程图片（上游演示里的 Unsplash 地址）对比工具不会等：第一个步骤（`rest`）里先等第一个 `img` 定位器，再 `waitForFunction` 等所有 `img` 都 `complete` 且 `naturalWidth > 0`，再等 400ms（例：clip-trimmer）。上游 `next/image` 的 `fill` 图片写成普通 `<img>`，用 `absolute inset-0 h-full w-full text-transparent` 代替 Next 的内联样式；带 `unoptimized` 时没有 srcset，`sizes` 去掉。
   - 圆角 `overflow-hidden` 框里的把手被夹到角上时，中心点落在圆角裁剪外，`ctx.drag(把手)` 什么都拖不动，步骤照样 0.00%：从框中心按下往外拖，并在侧图里核对读数。聚焦一个超出 `overflow-hidden` 框的把手会让框滚动，Tab 之前先把把手移回中间（例：focal-point-picker）。
   - 鼠标操作后用 `locator.focus()` 聚焦不会触发 `:focus-visible`，名为 “…-focus” 的步骤要先按一个无害的键（如 Shift）才看得到环。大角度旋转、缩放的照片可能只因合成方式不同差 0.01–0.05%（photo-straighten 在 ±45° 时两边都强制 `will-change: transform` 就回到 0.00%），记下实验结论即可。
   - 照片是 CSS `background-image` 时，`rest` 步骤收集演示里所有 `background-image` 地址，在页面里用 `new Image()` 预加载并等全部完成（例：contact-sheet）。聚焦的按钮被禁用后，Chrome 在下一次布局时把焦点移到 body：先强制一次布局再断言 `BODY`。
   - 挂载时就按容器宽度摆放内容的组件（例：shape-hero 的物理堆按 `world.width` 撒开），我们的 SSG 页面一加载就水合，量到的是套盒子前的宽度，上游懒挂载时盒子已套好：在步骤文件的 `options` 里写 `earlyBox: true`，盒子样式在页面开始解析时就注入。一直卡在一起的物理堆（拖动、甩出）对一个物理步长的相位差就会散成不同的堆，指针事件又按真实帧送达：这类步骤用 info，不碰堆的悬停、点击、聚焦放在拖动之前用 strict。被搅动的流体（ink-background）同理：只有搅动前的 `rest` 用 strict，搅动之后睡眠冻结的画面也继承了混沌差异，都用 info；流体在交互后 1–2 秒内盖到文字、静止和空闲时不盖，按下面形状的做法处理。组件在挂载时记 `born` 的，懒挂载的上游和一加载就水合的我们会差不到一帧的年龄（ink-background 11ms，临时补上后 `rest` 为 0.00%），记下实验即可，不改组件。可拖动的实心形状只在用户按住时才会盖到文字下面、静止时不会，而任何一种文字颜色都过不了“实心形状和页面底色”两边时，不改、不记录，在汇报里写明。
   - 用 `Math.random` 的组件：两边的 `Math.random` 已换成同一种子的生成器，但上游站点自己的模块会先取 2 个，Cloudflare 统计脚本也取、早晚不定。在 `options` 里写 `alignRandom: { oursSkip: 2 }`：上游拦掉统计脚本，我们在页面脚本运行前空取 2 个；数字用探针确认（组件第一次取随机数时两边已取了多少）（例：flow-field）。行为依赖毫秒级帧时刻的（点击时记 `performance.now()` 作为波纹起点），`syncStart.ready` 要标记组件自己的第一帧：第一次调用 `ready` 时包一层 `requestAnimationFrame`，标记画布有尺寸之后请求的第一个回调，配 `sliceMs: 1`。注意我们这边组件在水合时就挂载，第一帧的 rAF 在包装之前就请求了，“标记第一个回调”会晚一帧：我们这边改为标记第一帧末尾发出的那次请求，上游仍标记回调（例：rain-glass-background；flow-field、ink、caustics 用的是旧写法，残差已另有实验确认）。静止截图在 `syncStart` 时会等挂载后发出的图片请求完成（`trackImages`），组件自己用 `new Image()` 加载的远程照片不用写例外。组件用页面绝对时间做周期清理时，两边相位差一个懒挂载延迟，strict 截图选在避开两边清理的时刻。组件没有默认内容、文字只在演示里时，对比度修正改演示，记录的 `file` 写 `../apps/docs/src/demos/<slug>.vue`。
   - 把 rAF 时间戳或 `performance.now()` 直接代入绝对时间函数（`sin(t…)`）的组件，结果取决于页面的绝对时间和帧格相位，懒挂载的上游比我们晚几百毫秒。做法：上游用 `MutationObserver` 记下关键状态出现的页面时刻，我们这边把 `performance.now` 和 rAF 时间戳平移这个差值、取整到 1000/60ms 的整帧（不取整就对不上）；演示自己驱动的波形帧仍用 info，只把空闲状态和点击触发的状态做成 strict（例：ai-voice）。自动播放演示里很短的状态（空闲 1200ms），步骤里不要再推进固定的 300ms，否则会越过它。
   - 一直在流动的画布（`syncStart` 之后），两边的 rAF 帧格可能错开不到一帧，截图落在相差几毫秒的帧上，差异只在斜线的抗锯齿边缘（0.1–0.2%）。确认方法：在 `rest` 后加几个 1–16ms 的 info 步骤，看某一步是否回到 0.00%（例：background-paths）。dot-field 空闲时每 33ms 重采一次色调，同样受帧相位影响。空闲时隔帧才重绘的组件（topo-background 每 33ms），先在 `rest` 后用 1ms 的 info 步骤找出两边都重绘过的时刻，strict 步骤放在它之后。strict 截图只在边缘有差异时，先拿同一侧加载两次比一下（0.000% 就排除了 SwiftShader 的噪声），再在前后按 1ms 截图找出差一个物理步长的 16ms 窗口，把 strict 截图挪出窗口（例：drape-background 按住拉紧的布）。
   - `--steps` 跑超过 180 秒会被挪到后台：不要把输出重定向到文件，等完成通知后读 `parity-out/report.md` 和步骤图片。
   - 指针悬停会让格子变宽（swell）的组件，点同一个 x 坐标会点到别的格子；要选中特定一格时用键盘（End 再按 N 次 ArrowLeft）（例：uptime-card）。
   - `capture: 'viewport'` 的步骤里演示容器仍固定在左上角 720 宽、层级最高，会挡住落在那里的点击和拖动（步骤照样 0.00% 但什么都没发生）：点击、拖动放在 x > 720 的地方，被挡住的按钮用聚焦加 Enter；拖动之后焦点会落到 body，按键前先重新聚焦对话框里的按钮。传送到 body 的全屏对话框先查上游 `globals.css` 里的 `[role="dialog"]` 规则（例：lightbox-grid）。步骤文件也会做类型检查，定位用的辅助函数参数写 `string | RegExp`。
   - 传送到 body 的下拉菜单（Reka / Radix）落在 720 宽的演示容器范围里时，容器在上层，鼠标点菜单项会超时（“subtree intercepts pointer events”）：用 `ctx.click` 打开触发器，菜单里用方向键、Enter、Esc 操作。连续按方向键之间各 `advanceClock(page, 100)`，否则上游 Radix 和 Reka 停在不同的项上（例：ai-input-search）。我们 vendor 的 shadcn-vue `DropdownMenuItem` 把没写颜色的图标设成 `text-muted-foreground`，上游文档站的版本没有，选中项的对勾两边颜色不同（0.01%），是 vendor 差异，不用改。axe 在假时钟下会卡住，在真实时钟的页面上跑；`include('.stage')` 查不到传送出去的菜单，菜单文字的对比度手算。
   - 文件输入：在隐藏的 `input[type=file]` 上用 `setInputFiles` 喂文件，不要打开系统对话框；拖放状态用带 `DataTransfer`（里面放一个文件）的合成 `dragenter`、`dragleave` 事件（例：file-upload）。步骤文件里用 `Buffer` 要 `import { Buffer } from 'node:buffer'`。
   - 可滚动列表里的行可能在滚动边缘之外：`ctx.click` 点的是滚动前的中心点，会点到别的行，而两边一起点错时差异照样是 0。先 `locator.scrollIntoViewIfNeeded()`，再看 side 图里有没有和步骤名不符的状态（例：action-search-bar）。全选用 `ControlOrMeta+a`，macOS 上 `Control+a` 只是把光标移到行首。`pnpm parity` 的输出不要接 `head`：SIGPIPE 会中断运行，`report.md` 停在上一次的结果；重定向到文件再读。
   - 线上上游用的 lucide-react 比我们的 `@lucide/vue` 旧，少数图标被重画过（Pen、BookOpen、CalendarDays、CloudOff，可能还有 WifiOff），差异 0.01–0.05% 只落在这些图标上。确认办法：把两边这个图标的 SVG 路径导出来比较；确认后在汇报里写明，不要为此改图标或依赖。
   - 文字里插了变量（`Retry {n} failed`）：React 渲染成三个文本节点，Vue 是一个，Chrome 按节点分别排版，宽度差 1/64px，这一行右边的字形抗锯齿跟着变（inline-alert，0.01–0.08%）。确认办法：在我们页面里手动把文本节点拆成三个，宽度应当和上游一致；确认后写进汇报，不要为此拆节点。
   - Playwright 按名字找元素默认是子串匹配（`getByRole('menuitem', { name: 'Switch account' })` 会同时命中 “Back to Switch account”），字符串名字加 `exact: true`。
   - 已知的工具限制：motion-v 依赖的 motion-dom 14 里 `scheduleRender` 在 `time.now()` 不变时会跳过第二次渲染请求，假时钟下弹簧结束后 `jump()` 回原位的样式可能停在旧值（真实时钟下正常）。遇到“动画结束后残留旋转、位移”时，先用实验脚本在真实时钟下确认组件没问题，再把落在静止点上的操作做成 strict、留有残差的操作做成 info，不要为此改组件（例：avatar-picker 的 drag-back / drag-leftover）。拖动结束前在同一位置多发几次 `pointermove`，让两边的释放速度都是 0。
   - 释放速度从哪来决定拖动步骤怎么停：用事件 `timeStamp` 算的，松手前在同一位置发 10 次以上 `pointermove`、每次之间等约 20ms 真实时间（按事件衰减的速度每次只乘 0.6 左右，发一两次不够，例：tip-selector）；用 MotionValue `getVelocity()` 的，motion-dom 要假时钟 30ms 没有更新才归零，松手前要 `advanceClock(page, 100)`，只等真实时间没用（例：timezone-planner）。组件事件不要叫 `hover`（`vue-a11y/mouse-events-have-key-events` 会报）。
   - 演示在容器里垂直居中，操作会让卡片变高（加了标签、提示）时，整张卡片会移动：拖动时每一帧重新量目标的位置，不要用开始时量到的固定坐标，否则两边一起拖偏、差异照样接近 0（例：seat-map）。步骤名要和截图里的状态一致，打开 side 图核对。
   - 按下后焦点落在哪要两边对照（`document.activeElement`）：按钮里的 SVG、可滚动的内容会抢焦点，焦点环一消失差异就上去。上游 motion 元素上挂载后才变的样式，要去线上页面看它到底有没有写回（location-picker 的地图 `left/top` 上游一直停在服务端渲染的值，用 `upstreamCss` 抵消并写注释，组件照上游代码的意图写）。
   - 上游在渲染时记 `performance.now()`（每个调用的开始、结束时间，“Working 1.7s”这类读数）：假时钟下 React 的渲染比定时器晚，上游记到的时间偏大（ai-tool-calls 总时长上游 3.7s、我们 3.4s，正好是各调用时长之和），差异只落在最后一位数字上（约 0.06%）。确认我们的读数等于时长之和后写进汇报，不改组件。几个定时器经 React 状态串起来的演示，静止截图要更大的 `syncStart.staticMs`（ai-tool-calls 用 20000，ai-attachment 要 40000）。`v-for="(_, i) in 12"` 里的 `i` 从 0 开始，值才是 1 到 12（JSX 里的 `Array.from({ length })` 改写时容易错一位）。
   - 有 `syncStart` 的组件，静止截图也同步：加载期间暂停假时钟，推进到演示挂载，再推进 3 秒截图（`scripts/parity/run.ts` 的 `STATIC_SYNC_MS`）。循环周期整除 3000ms 时，这一刻正好是切换瞬间：我们（Vue，微任务里渲染）已经切换，上游（React 的调度不走假时钟）还没有，差异 10% 以上。不要写例外：先用探针在前后几百毫秒截图确认，再在 `syncStart.staticMs` 里换成两次切换之间已静止的时刻（例：ai-text-loading 每 1500ms 换词，用 3750）。motion 的 JS 动画（`staggerChildren`、`y` 等）`finishAnimations` 结束不了，要推进假时钟（ai-text-loading 换词后 700ms）。
   - 进入视口时自动播一下的组件（例：plucked-text 的问候拨弦），开始时间取决于各自页面的加载，第一个 strict 步骤要推进到足够久（plucked-text 用 8 秒），并把 `--steps` 连跑三次确认稳定在 0%；数字在阈值附近晃动说明还没静止，不算通过。
   - 布局、样式、字体都一致，却有整行文字差 1px（常见于 3D 变换的层）：先在实验脚本里把两边演示容器隐藏再显示，看是不是上游懒加载留下的光栅化状态。是的话在步骤文件里 `export const options = defineStepOptions({ repaint: true })`（静止截图也生效，例：card-flip）。会自己量尺寸或看可见性的组件不要开。
   - 演示比 720×400 的容器高（静止截图下半部分被裁掉，或步骤里要点的元素在容器外）：先量上游 `.preview-surface` 里演示内容的实际高度，在步骤文件里 `defineStepOptions({ box: { height } })`，高度取能装下内容的最小值，400 到 960 之间（静止截图也生效，例：bento-grid 720、card-stack 600）；超过 720 时这个组件的视口会自动加高到同样高度。宽度固定 720，不要为了装下内容改组件或演示。差异数字低不代表装下了：两边被裁掉同样的部分时差异照样接近 0，一定要打开 side 图看上下边缘（例：carousel-cards 在 400 时 0.01% 但标题被裁）。
   - 指针停在带提示的按钮上时，布局一变 Chrome 会再发一次 `pointerenter`，React 和 Vue 的时机不同，只有一边冒出提示。指针步骤结束后把鼠标移到演示里的空白处，再做键盘步骤（例：toolbar）。组件用 ResizeObserver 量容器再写 motion 值时，回调走真实时间，写上的值要等假时钟推进才渲染：第一个步骤先 `advanceClock(100)` 再截图。静止截图这边工具已处理：套上盒子后先等一次 ResizeObserver 送达（`page.ts` 的 `resizeDelivered`），再快进；以前 toolbar 大约每 8 次加载有 1 次停在旧尺寸的中心，偏 15–17px。
   - motion 的 `height: auto` 展开收起，在假时钟下上游有时停在差 1–2px 的中间值，垂直居中的卡片整体跟着移动（ai-loading 收起帧偶尔 14%）：收起、展开之后先 `finishAnimations`，等约 500ms 真实时间，再 `advanceClock(300)`。自动循环的演示，步骤用“每 50ms 推进一次直到某个状态出现”的辅助函数等状态，不要累加固定的 `advance`。
   - `finishAnimations` 会跳过无限循环的动画（比如闪烁的光标），只结束有限时长的动画。
   - 拖动类组件注意速度阈值：10 帧 × 16ms 拖 150px 约 940px/s，会被当成甩动直接提交；要测“提前松手回弹”就放慢（如 40ms 一帧）。松手前在原地停约 14 个真实帧，两边的松手速度都是 0，拖动步骤就能设成 strict；只有甩动依赖真实速度，设成 info。按住不放的中间状态是确定的，适合做 strict 步骤（例：smooth-tab）。
   - 根元素是链接的组件，步骤里用 `getByRole('link')`；松开鼠标前先把指针移出元素，否则会点到链接跳走，两边就对不上了。
   - 上游在 `useLayoutEffect` 里存下量到的高度、之后用它决定上下摆放的，Vue 里 `AnimatePresence` 内的内容会晚一拍换，存的高度落后一步：用的时候当场读 DOM（例：ai-citations 的预览卡片）。`lint:fix` 会把 `' '` 改成字面的不换行空格，再被 `no-irregular-whitespace` 拒绝，写成 `String.fromCharCode(160)` 常量。axe 的 `label-content-name-mismatch` 会把按钮里 `aria-hidden` 的字母头像算进可见文字，名称里已经有完整站名时按误报记（例：ai-citations、location-picker）。
   - motion-v 的 `AnimatePresence` 会在函数 ref 触发后一帧才把进场的子元素挂上去，ref 回调里直接 `focus()` 什么也不做（`isConnected` 为 false）：上游在 ref 里交接焦点的（接受、拒绝、撤销后把焦点移到新按钮），等元素挂上再聚焦，最多等几个 rAF（例：ai-diff-review 的 `focusWhenAttached`）。悬停步骤排在聚焦步骤后面时先 `blur()`，否则残留的聚焦环让步骤名不符。`box` 按能走到的最高状态（全部展开）定，不是按静止态。由 IntersectionObserver 启动的流式演示，默认 `staticMs` 可能让一边少渲染一行，取更大的值（ai-diff-review 用 6000）。
   - 选项里有字母头像或分块的 span 时，可访问名称会变成 “G GPT-5.6 …”，`getByRole(..., { name: /^GPT/ })` 等不到、每次卡 30 秒：用 `locator('button[role=radio]', { hasText })`。键盘焦点只靠背景色调表示的（约 1.1:1），按非文字对比度补一个 2px 环，画在面板里面免得被裁掉（例：ai-model-selector 的选项）。
   - 元素里 `{{ n }}%` 后面换行会多出一个尾随空格文本节点（“41% ”）：整串写进一个插值，`` {{ `${n}%` }} ``。流式写入时刚出现的词正在淡入，axe 可能扫到半透明的前景，和播放调暗一样用 `exclude` 只排除 `data-state="streaming"` 时的那些词（例：ai-token-alternatives）。每条分支都能回到起点（Back to、Reset）时不需要 `fresh`。
   - 上游按钮靠全局的 `button { outline: none }` 时可能完全没有键盘焦点指示：把聚焦步骤和前一步的截图逐像素比，0 个不同就是没有环，按非文字对比度补 2px 环（例：ai-branches 的 Edit、Previous、Next、Cancel、Send）。模板 `v-for` 里带类型的 `.filter(m => m.role !== CONST)` 会让 vue-tsc 报莫名的 `.value` 错误，挪到 script 里的 computed。批量替换 class 后 grep 一下有没有粘在一起的类名（`zinc-400opacity-0`）。静止截图里 `pathLength` 画线动画可能还没画完（ai-branches 0.02–0.03%，放大裁图确认是线段只画了一部分），推进时钟后的 rest 步骤为 0.00%。
   - 上游 rAF 播放头从只在渲染后才更新的 `nowRef` 累加的，假时钟下暂停点会差一两帧：运行中的帧记 info，暂停态用进度条（range input）的键盘 Home + ArrowRight × n 拖到整秒，就能 strict（例：ai-agent-lanes）。播放中“还没开始”的车道标签 `opacity-50` 和播放调暗同样按上游保留，用 `exclude` 只排除那些标签。带箭头、分隔符的插值字符串写成一个模板字面量，空格用 `od -c` 核对。`pnpm contrast` 不要加 `-s`；`white/8/50` 这种叠两层透明度的写法不支持，分开算。
   - `AnimatePresence mode="popLayout"` 里交叉淡入淡出的层用普通插槽时，离开的层重新渲染会读到新的状态、显示新阶段的内容：用 `v-for="layer in [phase]"` 加作用域插槽参数把每层冻住（例：ai-inline-edit 的 BarBody）。假时钟下还在离开的层不会自己消失：等新控件出现再 `finishAnimations`，不要等旧的消失。真实 `Range` 选区的步骤截图前不要推进假时钟，否则 450ms 的捕获定时器会先跑。用 `h()` 一次渲染整个 `<p>`（子节点数组）可以避免 Fragment 锚点多出空文本节点。线上上游偶尔（约 2/8 次加载）把挂载时就有的 `AnimatePresence` 子元素停在 opacity 0：ai-inline-edit 的步骤文件只在上游、只在这种情况下输入再删一个字触发重渲染（`unstickUpstreamBar`）；静止截图没有这个钩子，出现约 1.7%、上游侧没有编辑条时重跑。
   - 带错开退场延迟的 `AnimatePresence mode="wait"` 换值：上游（React）进场的元素按真实时间晚渲染，settle 一轮时上游那侧还是空的（0.3–0.9%），settle 两轮（推进、`finishAnimations`、真实等待，再来一遍）后为 0.00%（例：ai-redact 的占位符/真实值切换）。
   - 列表行为怪（拖动换位来回抖、假时钟下页面无限重渲染）先查 key 有没有重复，再怀疑库：上游 `uid('q')` 新生成的 `q-1` 和演示初始队列里的 `q-1` 撞了，React 只警告，Vue 的 keyed diff 会乱（例：ai-message-queue，`submit` 里跳过已用的 id）。motion-v 的 `ReorderGroup`/`ReorderItem` 在 key 唯一时和上游 Reorder 逐帧一致；`ReorderItem` 会自己设 `tabIndex`（第一行 0）并接管空格/方向键，传 `:tab-index="-1"` 并在行上拦掉这些键，保持上游的 Tab 顺序。Vue 移动 keyed 元素重排时元素会失焦，`nextTick` 后重新聚焦。`v-if` 输入框刚挂载就 `select()` 时 v-model 还没写值，等一个 `nextTick`。
   - SFC 根是 `MotionConfig` 时插槽由 `MotionConfig` 渲染，组件自己的 `onUpdated` 和渲染副作用在状态变化时不会再跑：React 的“每次渲染后”effect 改成对它读的状态做 post-flush `watch`（例：ai-memory 的焦点交接）。假时钟下用 rAF 轮询聚焦，次数很快用完，给 30 次左右。编辑框全选时文档站绿色的 `::selection` 会出现在截图里，用 `upstreamCss` 对齐上游的蓝色（例：ai-message-queue、ai-memory）。等退场动画结束的 `advanceUntil` 轮询里也要 `finish()` Web Animations，否则两边离开的行在假时钟下都不走。
   - textarea 里移动光标不要用 `End`、`Ctrl+End`、`ControlOrMeta+End`、`Ctrl+Home`（macOS 和 Linux 行为不同，上游在 `Ctrl+End` 后还丢过建议），点最后一行下方把光标放到末尾。React 的 `onSelect` 在光标单纯移动时也会触发，Vue 原生 `select` 不会：加 `focus`、`keyup`、`mouseup` 调同一个幂等检查（例：ai-autocomplete）。`vue/no-useless-v-bind` 不接受 `:prop="'a\nb'"`，在 script 里定义常量再绑定。
   - 子组件的 prop 不要叫 `slot`：`vue/no-deprecated-slot-attribute` 的自动修复会把 `:slot="x"` 改成 `<template #[x]>`，子元素整个消失（ai-schedule 改叫 `entry`）。
   - 步骤字段只有 name、run、advance、capture、check、limit、fresh；写错会直接报错。`fresh: true` 先关掉页面、重新打开演示（盒子、`upstreamCss`、`syncStart` 照常）再执行这一步，用于演示走到终点后回不去的互斥分支（例：ai-connect 的 Not now）。不要在步骤里 `page.reload()`，盒子和视口样式会丢。
3. `pnpm lint:fix`，再 `pnpm check`，必须通过。
4. ESLint 的 `regexp/no-unused-capturing-group` 不接受 `(,|\/)` 这类分组，用字符类 `[,/]`。这个环境里改文件一律用编辑工具：`sed -i` 不可用，用 Python 脚本改文件可能被权限检查拦下。
5. `pnpm lint:fix` 和 `pnpm build` 不要同时跑（lint 会撞上构建的临时目录）。`pnpm parity` 没有 `--help`，不认识的参数会直接开始全量对比并清空 `parity-out/`；用法看 `scripts/parity/run.ts` 开头的注释。
6. 不留临时文件、不留后台进程；不提交；不改上面没提到的文件（文档站界面、脚本、vendor、规格、依赖）——需要改就停下来报告。

## 4. 汇报

- 新增和修改的文件。
- parity 数字（亮色 / 暗色）、交互步骤结果（strict 全过、info 帧的数字）、a11y 结果，以及新增的误报、例外、对比度调整条目和理由。
- 和上游的每一处差异（API 或行为）及原因。
- 遇到的坑，以及建议补进 FR-2 的规则。
- `pnpm check` 的最终结果。
