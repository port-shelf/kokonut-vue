import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { advanceClock, defineSteps, finishAnimations } from '../step.ts'

// 数字滚动、头像进出、抖动、橡皮筋回弹都是 motion 的动画（rAF，受假时钟控制）。
// 抖动用 setTimeout(280ms)，也受假时钟控制。静止后再比较。

const spin = (root: Locator): Locator => root.getByRole('spinbutton')
const add = (root: Locator): Locator => root.getByRole('button', { name: 'Add a seat' })
const remove = (root: Locator): Locator => root.getByRole('button', { name: 'Remove a seat' })

function settle(ms = 1500) {
  return async ({ page }: StepContext): Promise<void> => {
    await advanceClock(page, ms)
    await finishAnimations(page)
  }
}

function focusSpin() {
  return async (ctx: StepContext): Promise<void> => {
    const el = spin(ctx.root)
    await el.waitFor()
    await el.focus()
  }
}

function press(keys: string[]) {
  return async (ctx: StepContext): Promise<void> => {
    await focusSpin()(ctx)
    for (const key of keys) {
      await ctx.key(key)
      await advanceClock(ctx.page, 100)
    }
    await settle()(ctx)
  }
}

function clicks(target: (root: Locator) => Locator, times: number) {
  return async (ctx: StepContext): Promise<void> => {
    for (let i = 0; i < times; i++) {
      await ctx.click(target(ctx.root))
      await advanceClock(ctx.page, 100)
    }
    await settle()(ctx)
  }
}

// 在数字上按下并横向拖动，原地停一会儿再松手。
function scrub(dx: number) {
  return async (ctx: StepContext): Promise<void> => {
    await ctx.drag(spin(ctx.root), dx, 0, { frames: 12, frameMs: 40 })
    await settle()(ctx)
  }
}

export default defineSteps([
  { name: 'rest' },
  { name: 'hover-number', run: ({ root, hover }) => hover(spin(root)), advance: 400 },
  { name: 'hover-add', run: ({ root, hover }) => hover(add(root)), advance: 400 },
  { name: 'add-seat', run: clicks(add, 1) },
  { name: 'add-to-overflow', run: clicks(add, 2) },
  { name: 'add-to-nine', run: clicks(add, 3) },
  { name: 'remove-seat', run: clicks(remove, 1) },
  { name: 'keys-arrow', run: press(['ArrowRight', 'ArrowRight', 'ArrowDown']) },
  { name: 'key-pageup', run: press(['PageUp']) },
  { name: 'key-end', run: press(['End']) },
  { name: 'key-home', run: press(['Home']) },
  { name: 'scrub-right', run: scrub(72) },
  { name: 'scrub-left', run: scrub(-48) },
  // 到最大值之后再点加号会抖动；抖动中途只记录，落定后严格比较。
  { name: 'at-max', run: press(['End']) },
  { name: 'shake-mid', run: async (ctx) => {
    await ctx.click(add(ctx.root))
    await advanceClock(ctx.page, 120)
  }, check: 'info' },
  { name: 'shake-end', run: settle(), check: 'strict' },
  { name: 'focus-ring', run: async (ctx) => {
    await focusSpin()(ctx)
    await ctx.key('Home')
    await ctx.key('ArrowRight')
    await settle()(ctx)
  } },
])
