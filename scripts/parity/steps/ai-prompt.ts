import { advanceClock, defineStepOptions, defineSteps } from '../step.ts'

// upstreamCss：registry/a11y-adjustments.json 里 ai-prompt 的改动套到上游上。
// 附件标签的聚焦环：上游亮色是 blue-500/60（2.16:1），暗色被 dark:ring-white/15 盖过；我们两种模式都用 blue-500。
export const options = defineStepOptions({
  upstreamCss: '.preview-surface label.has-focus-visible\\:ring-blue-500\\/60:has(:focus-visible) { --tw-ring-color: oklch(62.3% 0.214 259.815) !important; }',
})

export default defineSteps([
  { name: 'rest' },
  // 聚焦后按一下 Shift，focus-visible 才会出现：附件标签（has-focus-visible 环）。
  { name: 'focus-attach', run: async ({ root, key }) => {
    await root.getByLabel('Attach files').focus()
    await key('Shift')
  }, advance: 300 },
  { name: 'type', run: async ({ root, click, type }) => {
    await click(root.getByRole('textbox'))
    await type('Plan a launch for the new release')
  }, advance: 300 },
  { name: 'grow', run: async ({ key, type }) => {
    for (const line of ['one', 'two', 'three']) {
      await key('Shift+Enter')
      await type(line)
    }
  }, advance: 500 },
  { name: 'clear', run: async ({ key }) => {
    await key('Control+a')
    await key('Backspace')
  }, advance: 500 },
  // 模型菜单传送到 body，要截整个页面。
  { name: 'model-menu-open', run: ({ root, click }) => click(root.getByRole('button', { name: /Claude/ }).first()), advance: 800, capture: 'viewport' },
  // 传送出去的菜单在演示容器范围内，鼠标点菜单项偶尔被容器挡住（上游菜单没关，后面几步全错）：用键盘选第二项，按键之间推进假时钟。
  { name: 'model-menu-select', run: async ({ page, key }) => {
    for (let i = 0; i < 2; i++) {
      await key('ArrowDown')
      await advanceClock(page, 100)
    }
    await key('Enter')
  }, advance: 800 },
  { name: 'slash-menu', run: async ({ root, click, type }) => {
    await click(root.getByRole('textbox'))
    await type('/')
  }, advance: 500 },
  { name: 'slash-filter', run: ({ type }) => type('tr'), advance: 300 },
  { name: 'slash-pick', run: ({ key }) => key('Enter'), advance: 500 },
])
