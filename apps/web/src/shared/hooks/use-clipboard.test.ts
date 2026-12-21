// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useClipboard } from './use-clipboard'

function setClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
}

function setCopyCommand(result: boolean, onText: (text: string) => void) {
  const execCommand = vi.fn(() => {
    const event = new Event('copy', { cancelable: true })
    Object.defineProperty(event, 'clipboardData', { value: { setData: (_: string, text: string) => onText(text) } })
    window.dispatchEvent(event)
    return result
  })
  Object.defineProperty(document, 'execCommand', { configurable: true, value: execCommand })
  return execCommand
}

afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(document, 'execCommand')
})

describe('useClipboard', () => {
  it('writes through the Clipboard API and flags the copy for a while', async () => {
    vi.useFakeTimers()
    const writeText = vi.fn().mockResolvedValue(undefined)
    setClipboard(writeText)
    const { result } = renderHook(() => useClipboard({ resetAfterMs: 1000 }))
    let done = false
    await act(async () => {
      done = await result.current.copy('xin chào')
    })
    expect(done).toBe(true)
    expect(writeText).toHaveBeenCalledWith('xin chào')
    expect(result.current.isCopied).toBe(true)
    act(() => vi.advanceTimersByTime(1000))
    expect(result.current.isCopied).toBe(false)
  })

  it('falls back to the copy command when the frame refuses the API', async () => {
    setClipboard(vi.fn().mockRejectedValue(new DOMException('refused', 'NotAllowedError')))
    let copied = ''
    const execCommand = setCopyCommand(true, (text) => (copied = text))
    const { result } = renderHook(() => useClipboard())
    let done = false
    await act(async () => {
      done = await result.current.copy('단어')
    })
    expect(done).toBe(true)
    expect(execCommand).toHaveBeenCalledWith('copy')
    expect(copied).toBe('단어')
  })

  it('answers false for any other failure, without the copy command', async () => {
    setClipboard(vi.fn().mockRejectedValue(new Error('no')))
    const execCommand = setCopyCommand(true, () => {})
    const { result } = renderHook(() => useClipboard())
    let done = true
    await act(async () => {
      done = await result.current.copy('x')
    })
    expect(done).toBe(false)
    expect(execCommand).not.toHaveBeenCalled()
    expect(result.current.isCopied).toBe(false)
  })
})
