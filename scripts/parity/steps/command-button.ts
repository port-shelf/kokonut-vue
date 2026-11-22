import { defineStepOptions, defineSteps } from '../step.ts'

// upstreamCss 里的聚焦环、图形颜色：a11y-adjustments.json 里记录的非文字对比度调整套到上游上，比较只看有意改动以外的部分。
export const options = defineStepOptions({
  upstreamCss: `
    html:not(.dark) .preview-surface .focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: oklch(55.2% 0.016 285.938) !important; }
    html.dark .preview-surface .focus-visible\\:ring-zinc-400\\/50:focus-visible { --tw-ring-color: oklch(70.5% 0.015 286.067) !important; }
  `,
})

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
