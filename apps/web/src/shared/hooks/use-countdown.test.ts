// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useCountdown } from './use-countdown'

describe('useCountdown', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('is idle until restarted, then ticks down to 0', () => {
    const { result } = renderHook(() => useCountdown(3))
    expect(result.current.left).toBe(0)

    act(() => result.current.restart())
    expect(result.current.left).toBe(3)

    act(() => vi.advanceTimersByTime(1000))
    expect(result.current.left).toBe(2)

    act(() => vi.advanceTimersByTime(2000))
    expect(result.current.left).toBe(0)
  })

  it('restarts from a custom length and can be stopped', () => {
    const { result } = renderHook(() => useCountdown(60))
    act(() => result.current.restart(10))
    expect(result.current.left).toBe(10)
    act(() => result.current.stop())
    expect(result.current.left).toBe(0)
  })
})
