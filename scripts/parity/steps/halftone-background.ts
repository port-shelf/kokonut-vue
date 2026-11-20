import { advanceClock, defineSteps } from '../step.ts'

export default defineSteps([
  { name: 'rest' },
  { name: 'loupe-enter', run: ({ page }) => page.mouse.move(300, 160), advance: 100, check: 'info' },
  { name: 'loupe', advance: 700 },
  { name: 'loupe-moved', run: async ({ page }) => {
    await page.mouse.move(420, 220, { steps: 6 })
    await advanceClock(page, 100)
  }, advance: 700 },
  { name: 'loupe-leave', run: ({ page }) => page.mouse.move(900, 600), advance: 1200 },
  { name: 'press', run: async ({ page }) => {
    await page.mouse.move(200, 250)
    await page.mouse.down()
  }, advance: 700 },
  { name: 'release', run: ({ page }) => page.mouse.up(), advance: 1200 },
])
