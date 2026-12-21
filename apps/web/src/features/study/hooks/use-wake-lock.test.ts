// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useWakeLock } from './use-wake-lock'

function fakeLock() {
  const target = new EventTarget()
  return Object.assign(target, { release: vi.fn(() => Promise.resolve()) })
}

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'wakeLock')
  setVisibility('visible')
})

describe('useWakeLock', () => {
  it('asks for a screen lock while mounted and releases it on unmount', async () => {
    const lock = fakeLock()
    const request = vi.fn(() => Promise.resolve(lock))
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })
    const { unmount } = renderHook(() => useWakeLock())
    await vi.waitFor(() => expect(request).toHaveBeenCalledWith('screen'))
    await Promise.resolve()
    unmount()
    expect(lock.release).toHaveBeenCalledTimes(1)
  })

  it('asks again when the page returns after the browser dropped the lock', async () => {
    const first = fakeLock()
    const second = fakeLock()
    const request = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second)
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })
    renderHook(() => useWakeLock())
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1))
    await Promise.resolve()
    setVisibility('hidden')
    first.dispatchEvent(new Event('release'))
    setVisibility('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2))
  })

  it('does nothing when the browser has no Wake Lock API or the lock is refused', async () => {
    expect(() => renderHook(() => useWakeLock()).unmount()).not.toThrow()
    const request = vi.fn(() => Promise.reject(new DOMException('denied', 'NotAllowedError')))
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })
    const { unmount } = renderHook(() => useWakeLock())
    await vi.waitFor(() => expect(request).toHaveBeenCalled())
    expect(() => unmount()).not.toThrow()
  })

  it('does not ask while inactive', () => {
    const request = vi.fn(() => Promise.resolve(fakeLock()))
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })
    renderHook(() => useWakeLock(false))
    expect(request).not.toHaveBeenCalled()
  })
})
