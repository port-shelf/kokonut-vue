import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'
import { LIGHT_FOCUS_RING_500 } from '../upstream-css.ts'

// upstreamCss 里的聚焦环、图形颜色：a11y-adjustments.json 里记录的非文字对比度调整套到上游上，比较只看有意改动以外的部分。
export const options = defineStepOptions({
  upstreamCss: `
    ${LIGHT_FOCUS_RING_500}
  `,
})

// 弹簧、读数滚动都是 motion 的值（rAF，受假时钟控制）；滚动用 Web Animations，截图前 finishAnimations。
// 松手速度用事件的 timeStamp（真实时间）：拖动结束前真实地停 150ms，两边都当作“放置”（速度 0），可以 strict；
// 不停就松手的甩动，结果由真实速度决定，只用 info。

const knob = (root: Locator): Locator => root.getByRole('slider')

function settle(ms = 1500) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await finishAnimations(page)
  }
}

async function focusKnob(root: Locator): Promise<void> {
  const el = knob(root)
  await el.waitFor()
  await el.focus()
}

function pressKeys(...keys: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    await focusKnob(ctx.root)
    for (const k of keys)
      await ctx.key(k)
    await settle()(ctx)
  }
}

// 在旋钮上沿半径 50px 的圆弧从 fromDeg 拖到 toDeg（0° 在正上方，顺时针为正）。
function arcDrag(fromDeg: number, toDeg: number, options: { frames?: number, pause?: boolean } = {}) {
  const { frames = 12, pause = true } = options
  return async (ctx: StepContext): Promise<void> => {
    const { page } = ctx
    const box = await knob(ctx.root).boundingBox()
    if (!box)
      throw new Error('找不到旋钮')
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2
    const at = (deg: number): [number, number] => [cx + 50 * Math.sin((deg * Math.PI) / 180), cy - 50 * Math.cos((deg * Math.PI) / 180)]
    await page.mouse.move(...at(fromDeg))
    await page.mouse.down()
    for (let i = 1; i <= frames; i++) {
      await page.mouse.move(...at(fromDeg + ((toDeg - fromDeg) * i) / frames))
      await advanceClock(page, 40)
    }
    if (pause) {
      await page.mouse.move(...at(toDeg))
      await page.waitForTimeout(150)
    }
    await page.mouse.up()
    await settle(3000)(ctx)
  }
}

export default defineSteps([
  { name: 'rest' },
  { name: 'hover', run: ({ root, hover }) => hover(knob(root)), advance: 300 },
  { name: 'focus', run: async ({ root }) => focusKnob(root), advance: 400 },
  { name: 'arrow-right', run: pressKeys('ArrowRight', 'ArrowRight', 'ArrowRight') },
  { name: 'arrow-down', run: pressKeys('ArrowDown') },
  { name: 'page-up', run: pressKeys('PageUp') },
  { name: 'end', run: pressKeys('End') },
  { name: 'past-end', run: pressKeys('ArrowRight') },
  { name: 'home', run: pressKeys('Home') },
  { name: 'page-down', run: pressKeys('PageDown') },
  { name: 'wheel', run: async (ctx) => {
    await focusKnob(ctx.root)
    await ctx.hover(knob(ctx.root))
    await ctx.page.mouse.wheel(0, -120)
    await settle()(ctx)
  } },
  { name: 'drag-place', run: arcDrag(-60, 30) },
  { name: 'drag-back', run: arcDrag(30, -90) },
  { name: 'drag-past-max', run: async (ctx) => {
    await arcDrag(-40, 170, { frames: 20 })(ctx)
  } },
  { name: 'drag-past-min', run: arcDrag(170, -170, { frames: 20 }) },
  { name: 'double-click', run: async (ctx) => {
    await ctx.hover(knob(ctx.root))
    await knob(ctx.root).dblclick()
    await settle()(ctx)
  } },
  // 甩动：滑行的距离由真实时间决定，两边不同，只记录。
  { name: 'flick', run: arcDrag(-60, 60, { frames: 4, pause: false }), check: 'info' },
])
