import type { StepContext } from '../step.ts'
import { advanceClock, defineSteps, finishAnimations } from '../step.ts'

// 加号、减号用 pointerdown 步进，按住后由 setTimeout 重复（受假时钟控制）；
// 宽度、滚动数字、气泡的进出场走 motion 的 Web Animations，静止状态前先 finishAnimations。
const oatAdd = ({ root }: StepContext): ReturnType<StepContext['root']['getByRole']> => root.getByRole('button', { name: 'Add Oat milk to cart' })
const oatPlus = ({ root }: StepContext): ReturnType<StepContext['root']['getByRole']> => root.getByRole('button', { name: 'One more Oat milk' })
const oatMinus = ({ root }: StepContext): ReturnType<StepContext['root']['getByRole']> => root.getByRole('button', { name: /^(One less|Remove) Oat milk$/ })

async function settle(ctx: StepContext): Promise<void> {
  await finishAnimations(ctx.page)
}

export default defineSteps([
  { name: 'rest' },
  { name: 'add-oat-start', run: ctx => ctx.click(oatAdd(ctx)), advance: 100, check: 'info' },
  { name: 'add-oat', run: settle, advance: 300 },
  { name: 'plus-click', run: async (ctx) => {
    await ctx.click(oatPlus(ctx))
    await settle(ctx)
  } },
  { name: 'hold-plus-mid', run: ctx => ctx.down(oatPlus(ctx)), advance: 900, check: 'info' },
  { name: 'hold-plus-limit', run: async (ctx) => {
    await ctx.up()
    await settle(ctx)
  } },
  { name: 'limit-gone', run: async (ctx) => {
    await ctx.page.mouse.move(5, 5)
    await advanceClock(ctx.page, 2000)
    await settle(ctx)
  } },
  { name: 'hold-minus-mid', run: ctx => ctx.down(oatMinus(ctx)), advance: 600, check: 'info' },
  { name: 'hold-minus-stops-at-one', run: async (ctx) => {
    await advanceClock(ctx.page, 2500)
    await ctx.up()
    await ctx.page.mouse.move(5, 5)
    await settle(ctx)
  } },
  { name: 'remove-last', run: async (ctx) => {
    await ctx.click(oatMinus(ctx))
    await ctx.page.mouse.move(5, 5)
    await advanceClock(ctx.page, 100)
    await ctx.page.waitForTimeout(300)
    await settle(ctx)
  } },
  { name: 'keyboard-add', run: async (ctx) => {
    await ctx.key('Enter')
    await settle(ctx)
  } },
  { name: 'keyboard-plus', run: async (ctx) => {
    await ctx.key('Space')
    await settle(ctx)
  } },
  { name: 'cherries-to-limit', run: async (ctx) => {
    await ctx.click(ctx.root.getByRole('button', { name: 'Add Cherries to cart' }))
    await settle(ctx)
    const plus = ctx.root.getByRole('button', { name: 'One more Cherries' })
    await ctx.click(plus)
    await ctx.click(plus)
    await ctx.click(plus)
    await advanceClock(ctx.page, 200)
    await settle(ctx)
  } },
  { name: 'checkout-hover', run: async (ctx) => {
    await ctx.hover(ctx.root.getByRole('button', { name: 'Checkout' }))
    await advanceClock(ctx.page, 2000)
    await settle(ctx)
  } },
])
