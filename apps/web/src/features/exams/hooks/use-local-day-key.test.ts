// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useLocalDayKey } from './use-local-day-key'

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('useLocalDayKey', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 17, 23, 59, 0))
  })

  afterEach(() => {
    setVisibility('visible')
    vi.useRealTimers()
  })

  it('turns to the next local day at midnight while the screen stays open', () => {
    const { result } = renderHook(() => useLocalDayKey())
    expect(result.current).toBe('2026-12-17')
    act(() => {
      vi.advanceTimersByTime(2 * 60_000)
    })
    expect(result.current).toBe('2026-12-18')
    act(() => {
      vi.advanceTimersByTime(24 * 60 * 60_000)
    })
    expect(result.current).toBe('2026-12-19')
  })

  it('reads the day again when the app comes back to the front', () => {
    const { result } = renderHook(() => useLocalDayKey())
    act(() => setVisibility('hidden'))
    vi.setSystemTime(new Date(2026, 11, 19, 8, 0, 0))
    expect(result.current).toBe('2026-12-17')
    act(() => setVisibility('visible'))
    expect(result.current).toBe('2026-12-19')
  })

  it('leaves no timer or listener behind after unmount', () => {
    const removed = vi.spyOn(document, 'removeEventListener')
    const { unmount } = renderHook(() => useLocalDayKey())
    unmount()
    expect(vi.getTimerCount()).toBe(0)
    expect(removed).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
    removed.mockRestore()
  })
})
