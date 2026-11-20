import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useCopyToClipboard } from './useCopyToClipboard'

// writeText 的 then 回调在微任务里执行。不能用 vi.waitFor：它在假计时器下会推进时间。
async function flushMicrotasks(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
}

describe('useCopyToClipboard', () => {
  let writeText: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.useFakeTimers()
    writeText = vi.fn(() => Promise.resolve())
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('复制成功后 isCopied 变为 true，timeout 后恢复，并调用 onCopy', async () => {
    const onCopy = vi.fn()
    const { isCopied, copyToClipboard } = useCopyToClipboard({ timeout: 1000, onCopy })
    copyToClipboard('hello')
    await flushMicrotasks()
    expect(isCopied.value).toBe(true)
    expect(writeText).toHaveBeenCalledWith('hello')
    expect(onCopy).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(999)
    expect(isCopied.value).toBe(true)
    vi.advanceTimersByTime(1)
    expect(isCopied.value).toBe(false)
  })

  it('空字符串不复制', () => {
    const { isCopied, copyToClipboard } = useCopyToClipboard()
    copyToClipboard('')
    expect(writeText).not.toHaveBeenCalled()
    expect(isCopied.value).toBe(false)
  })

  it('剪贴板 API 不可用时什么也不做', () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: undefined })
    const { isCopied, copyToClipboard } = useCopyToClipboard()
    expect(() => copyToClipboard('hello')).not.toThrow()
    expect(isCopied.value).toBe(false)
  })

  it('作用域销毁时清掉计时器', async () => {
    const scope = effectScope()
    const api = scope.run(() => useCopyToClipboard({ timeout: 1000 }))!
    api.copyToClipboard('hello')
    await flushMicrotasks()
    expect(api.isCopied.value).toBe(true)
    scope.stop()
    expect(vi.getTimerCount()).toBe(0)
  })
})
