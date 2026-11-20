import { defineSteps } from '../step.ts'

export default defineSteps([
  { name: 'rest' },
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
  { name: 'model-menu-select', run: ({ page }) => page.getByRole('menuitem').nth(1).click(), advance: 800 },
  { name: 'slash-menu', run: async ({ root, click, type }) => {
    await click(root.getByRole('textbox'))
    await type('/')
  }, advance: 500 },
  { name: 'slash-filter', run: ({ type }) => type('tr'), advance: 300 },
  { name: 'slash-pick', run: ({ key }) => key('Enter'), advance: 500 },
])
