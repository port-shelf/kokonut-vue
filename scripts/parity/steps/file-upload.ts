import type { Locator } from 'playwright'
import type { StepContext } from '../step.ts'
import { Buffer } from 'node:buffer'
import { advanceClock, defineStepOptions, defineSteps, finishAnimations } from '../step.ts'

// 演示带 5 行和提示，比默认的 720×400 容器高。
export const options = defineStepOptions({ box: { height: 580 } })

// 1x1 的 PNG，行里显示图片缩略图。
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

function file(name: string, mimeType: string, buffer: Buffer = Buffer.from(`content of ${name}`)): { name: string, mimeType: string, buffer: Buffer } {
  return { name, mimeType, buffer }
}

const zone = (root: Locator): Locator => root.getByRole('button', { name: /^(Drop|Release|File limit)/ })

async function pick(root: Locator, files: Array<{ name: string, mimeType: string, buffer: Buffer }>): Promise<void> {
  await root.locator('input[type=file]').setInputFiles(files)
}

// 在拖放区上派发带文件的拖拽事件（真实的原生拖拽没法用 Playwright 模拟）。
async function dragEvent(root: Locator, type: 'dragenter' | 'dragleave'): Promise<void> {
  await zone(root).evaluate((el, eventType) => {
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File(['x'], 'dragged.txt', { type: 'text/plain' }))
    el.dispatchEvent(new DragEvent(eventType, { bubbles: true, cancelable: true, dataTransfer }))
  }, type)
}

// 上传进度由 Math.random 推进，两边每次不同：进度中的帧用 info，等全部结束后再用 strict。
// 每三个文件里第 2 个（下标 1）首次上传会在 58% 失败。
async function settle(ctx: StepContext, ms = 9000): Promise<void> {
  await advanceClock(ctx.page, ms)
  await finishAnimations(ctx.page)
}

export default defineSteps([
  { name: 'rest' },
  { name: 'drag-over', run: ({ root }) => dragEvent(root, 'dragenter'), advance: 400 },
  { name: 'drag-leave', run: ({ root }) => dragEvent(root, 'dragleave'), advance: 400 },
  // 4 个文件：前 3 个并发上传，第 4 个在排队。
  { name: 'add-files', run: ({ root }) => pick(root, [file('report.pdf', 'application/pdf'), file('photo.png', 'image/png', PNG), file('notes.txt', 'text/plain'), file('archive.zip', 'application/zip')]), advance: 100, check: 'info' },
  { name: 'uploading', advance: 600, check: 'info' },
  { name: 'settled', run: ctx => settle(ctx) },
  { name: 'retry', run: async (ctx) => {
    await ctx.click(ctx.root.getByRole('button', { name: 'Retry photo.png' }))
    await settle(ctx)
  } },
  { name: 'remove', run: async (ctx) => {
    await ctx.click(ctx.root.getByRole('button', { name: 'Remove notes.txt' }))
    await settle(ctx, 1000)
  } },
  // 剩 3 个：再选一个超大文件（被拒绝）和 3 个小文件（只剩 2 个名额，1 个被跳过）。
  { name: 'limit', run: async (ctx) => {
    await pick(ctx.root, [file('huge.mov', 'video/quicktime', Buffer.alloc(5 * 1024 * 1024 + 1)), file('a.txt', 'text/plain'), file('b.txt', 'text/plain'), file('c.txt', 'text/plain')])
    await settle(ctx)
  } },
  { name: 'remove-rejected', run: async (ctx) => {
    await ctx.click(ctx.root.getByRole('button', { name: 'Remove huge.mov' }))
    await settle(ctx, 1000)
  } },
  { name: 'clear', run: async (ctx) => {
    await ctx.click(ctx.root.getByRole('button', { name: 'Clear', exact: true }))
    await settle(ctx, 1000)
  } },
  // 取消：上传途中点 Cancel all。
  { name: 'cancel-start', run: ({ root }) => pick(root, [file('one.pdf', 'application/pdf'), file('two.pdf', 'application/pdf')]), advance: 600, check: 'info' },
  { name: 'cancel-all', run: async (ctx) => {
    await ctx.click(ctx.root.getByRole('button', { name: 'Cancel all' }))
    await settle(ctx, 1000)
  } },
])
