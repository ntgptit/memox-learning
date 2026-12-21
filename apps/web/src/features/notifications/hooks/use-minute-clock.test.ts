// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useMinuteClock } from './use-minute-clock'

describe('useMinuteClock', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-25T08:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('starts at the current time and moves on once a minute, not sooner', () => {
    const { result } = renderHook(() => useMinuteClock())
    expect(result.current.toISOString()).toBe('2026-11-25T08:00:00.000Z')
    act(() => vi.advanceTimersByTime(59_000))
    expect(result.current.toISOString()).toBe('2026-11-25T08:00:00.000Z')
    act(() => vi.advanceTimersByTime(1_000))
    expect(result.current.toISOString()).toBe('2026-11-25T08:01:00.000Z')
  })

  it('stops its timer when the page goes away', () => {
    const { unmount } = renderHook(() => useMinuteClock())
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
