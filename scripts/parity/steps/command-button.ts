import { defineSteps } from '../step.ts'

// 三个按钮：mod+k（global 关闭）、c、shift+n。比较悬停、按下时键帽下沉、真实快捷键按下和松开。
// 键帽的下沉是 CSS 过渡（走真实时间），所以按键后额外等真实时间再截图。
export default defineSteps([
  { name: 'rest' },
  { name: 'hover', run: ({ root, hover }) => hover(root.getByRole('button').nth(0)), advance: 300 },
  { name: 'press', run: ({ root, down }) => down(root.getByRole('button').nth(0)), advance: 300 },
  { name: 'release', run: async ({ up, page }) => {
    await up()
    await page.waitForTimeout(300)
  }, advance: 300 },
  { name: 'key-c-down', run: async ({ page }) => {
    await page.mouse.move(5, 5)
    await page.keyboard.down('c')
    await page.waitForTimeout(300)
  }, advance: 300 },
  { name: 'key-c-up', run: async ({ page }) => {
    await page.keyboard.up('c')
    await page.waitForTimeout(300)
  }, advance: 300 },
  { name: 'shift-down', run: async ({ page }) => {
    await page.keyboard.down('Shift')
    await page.waitForTimeout(300)
  }, advance: 300 },
  { name: 'shift-n-down', run: async ({ page }) => {
    await page.keyboard.down('n')
    await page.waitForTimeout(300)
  }, advance: 300 },
  { name: 'shift-n-up', run: async ({ page }) => {
    await page.keyboard.up('n')
    await page.keyboard.up('Shift')
    await page.waitForTimeout(300)
  }, advance: 300 },
  { name: 'keyboard-focus', run: async ({ page }) => {
    await page.keyboard.press('Tab')
  }, advance: 300 },
])
