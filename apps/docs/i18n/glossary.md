# 翻译术语表

文档站四种语言的术语和写法约定（FR-7）。界面文案（`i18n/<locale>.json`）和组件文案（`content/<locale>/…`）都按这里翻译；新增或改动术语时先改这张表，再改文案。英文是源语言，以 `en.json` 和上游文案为准。

## 不翻译

这些词在所有语言里原样保留，大小写和连字符也不改：

- 产品和项目名：Kokonut UI、kokonut-vue、Vue、Tailwind CSS、shadcn-vue、Reka UI、motion-v、Lucide、GitHub、npm、pnpm、yarn、bun
- 组件名：Hold Button、AI Input Selector 等全部 116 个组件名，和上游一致，方便搜索、对照上游和安装
- 代码里出现的东西：属性名、事件名、插槽名、文件路径、命令、`components.json`、`cn`、`registry`、`composable`
- 属性说明（Props 表里的 JSDoc）：四种语言都显示英文
- 组件编号：BT-05 这类

## 术语

| English | 简体中文 | 日本語 | 한국어 |
|---|---|---|---|
| component | 组件 | コンポーネント | 컴포넌트 |
| demo / preview | 演示 | デモ | 데모 |
| code | 代码 | コード | 코드 |
| source | 源码 | ソースコード | 소스 코드 |
| install / installation | 安装 | インストール | 설치 |
| dependency | 依赖 | 依存関係 | 의존성 |
| package manager | 包管理器 | パッケージマネージャー | 패키지 매니저 |
| namespace | 命名空间 | 名前空間 | 네임스페이스 |
| registry | registry（不译） | registry（不译） | registry（不译） |
| composable | composable（不译） | composable（不译） | composable（不译） |
| props | 属性 | プロパティ | 속성 |
| port（名词，移植版） | 移植 | 移植版 | 포팅 버전 |
| port（动词） | 移植 | 移植する | 포팅하다 |
| unofficial | 非官方 | 非公式 | 비공식 |
| upstream | 上游 | アップストリーム | 업스트림 |
| not affiliated with | 没有隶属关系 | 関係はありません | 관련이 없습니다 |
| category | 分类 | カテゴリ | 카테고리 |
| search | 搜索 | 検索 | 검색 |
| theme / light / dark / system | 主题 / 亮色 / 暗色 / 系统 | テーマ / ライト / ダーク / システム | 테마 / 라이트 / 다크 / 시스템 |
| copy / copied | 复制 / 已复制 | コピー / コピーしました | 복사 / 복사됨 |
| animated component | 动画组件 | アニメーション付きコンポーネント | 애니메이션 컴포넌트 |
| docs | 文档 | ドキュメント | 문서 |

分类名：

| slug | English | 简体中文 | 日本語 | 한국어 |
|---|---|---|---|---|
| ai | AI | AI | AI | AI |
| backgrounds | Backgrounds | 背景 | 背景 | 배경 |
| cards | Cards | 卡片 | カード | 카드 |
| navigation | Navigation | 导航 | ナビゲーション | 내비게이션 |
| inputs | Inputs | 输入 | 入力 | 입력 |
| media | Media | 媒体 | メディア | 미디어 |
| feedback | Feedback | 反馈 | フィードバック | 피드백 |
| texts | Texts | 文字 | テキスト | 텍스트 |
| buttons | Buttons | 按钮 | ボタン | 버튼 |

## 写法

- **简体中文**：中文和英文、数字之间加一个空格（`116 个组件`、`用 shadcn-vue 安装`）；用全角标点；说明性文字用“你”，不用“您”。
- **日本語**：です・ます調；日本語と英数字の間にスペースを入れない（`116個のコンポーネント`、`shadcn-vueでインストール`）；句読点は「、。」。
- **한국어**：합니다체를 쓴다；띄어쓰기는 표준 맞춤법을 따른다（`컴포넌트 116개`）；문장 부호는 영문 부호를 쓴다。

## 占位符

`{count}`、`{path}`、`{file}`、`{theme}`、`{commit}`、`{components}`、`{utils}`、`{kokonut}` 原样保留，可以挪位置，不能删或改名；`pnpm i18n:check` 会检查。
