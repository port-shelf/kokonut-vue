import { defineSteps } from '../step.ts'

export default defineSteps([
  { name: 'rest' },
  { name: 'hover-split', run: ({ root, hover }) => hover(root.getByRole('link', { name: 'Notes' })), advance: 100, check: 'info' },
  { name: 'hover-settled', advance: 900 },
  { name: 'leave', run: ({ page }) => page.mouse.move(640, 600), advance: 1000 },
  { name: 'click-work', run: ({ root, click }) => click(root.getByRole('link', { name: 'Work' })), advance: 1000 },
  { name: 'arrow-keys', run: async ({ key }) => {
    await key('ArrowRight')
    await key('ArrowRight')
  }, advance: 1000 },
  { name: 'end-key', run: ({ key }) => key('End'), advance: 1000 },
])
