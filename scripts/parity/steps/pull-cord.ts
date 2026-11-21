import { defineStepOptions, defineSteps } from '../step.ts'

// 演示比默认的 400px 容器高，加高容器，整个演示都参与比较。
export const options = defineStepOptions({ box: { height: 440 } })

// 拉绳是 SVG 里的绳子模拟（固定步长 Verlet，用 rAF 驱动，受假时钟控制）。
// 拖拽中和松手后的摆动用 info；等绳子静止（约 4 秒）后的状态用 strict。
// 珠子是 svg 里唯一的顶层 <g>；开关的键盘入口是 role=switch 的隐藏按钮。
export default defineSteps([
  { name: 'rest' },
  { name: 'hover-bead', run: ({ root, hover }) => hover(root.locator('svg > g')), advance: 300 },
  { name: 'grab', run: ({ root, down }) => down(root.locator('svg > g')), advance: 300, check: 'info' },
  { name: 'short-pull', run: ({ page }) => page.mouse.move(180, 250), advance: 300, check: 'info' },
  { name: 'release-short', run: ({ up }) => up(), advance: 4000 },
  { name: 'pull-off', run: ({ root, drag }) => drag(root.locator('svg > g'), 0, 70, { frames: 10, release: false }), advance: 200, check: 'info' },
  { name: 'release-off', run: ({ up }) => up(), advance: 300, check: 'info' },
  { name: 'swing-back', advance: 4000 },
  { name: 'pull-on', run: ({ root, drag }) => drag(root.locator('svg > g'), 0, 70, { frames: 10 }), advance: 4000 },
  { name: 'pull-sideways', run: ({ root, drag }) => drag(root.locator('svg > g'), 40, 40, { frames: 8 }), advance: 4000 },
  { name: 'keyboard-focus', run: async ({ root, page }) => {
    await root.getByRole('switch').focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
  }, advance: 300 },
  { name: 'keyboard-toggle', run: ({ key }) => key('Space'), advance: 4000 },
])
