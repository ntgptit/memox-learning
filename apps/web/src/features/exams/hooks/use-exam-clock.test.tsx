import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useExamClock } from './use-exam-clock'

describe('useExamClock', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('freezes the countdown while paused for audio loading and extends the deadline when resumed', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-14T00:00:00.000Z'))
    const deadlineAt = '2026-12-14T00:01:00.000Z'
    const onTimeUp = vi.fn()
    const onPauseEnd = vi.fn()

    const { result, rerender } = renderHook(
      ({ paused }: { paused: boolean }) => useExamClock(deadlineAt, 0, true, onTimeUp, paused, onPauseEnd),
      { initialProps: { paused: true } },
    )

    expect(result.current.remainingMs).toBe(60_000)

    act(() => {
      vi.advanceTimersByTime(15_000)
    })
    expect(result.current.remainingMs).toBe(60_000)
    expect(onTimeUp).not.toHaveBeenCalled()
    expect(onPauseEnd).not.toHaveBeenCalled()

    rerender({ paused: false })
    expect(onPauseEnd).toHaveBeenCalledWith(15_000)
    expect(result.current.remainingMs).toBe(60_000)

    act(() => {
      vi.advanceTimersByTime(5_000)
    })
    expect(result.current.remainingMs).toBe(55_000)

    rerender({ paused: true })
    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(result.current.remainingMs).toBe(55_000)

    rerender({ paused: false })
    expect(onPauseEnd).toHaveBeenLastCalledWith(10_000)
    expect(result.current.remainingMs).toBe(55_000)

    act(() => {
      vi.advanceTimersByTime(55_000)
    })
    expect(result.current.remainingMs).toBe(0)
    expect(onTimeUp).toHaveBeenCalledOnce()
  })

  it('does not drift deadline locally when onPauseEnd is omitted', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-14T00:00:00.000Z'))
    const deadlineAt = '2026-12-14T00:01:00.000Z'
    const onTimeUp = vi.fn()

    const { result, rerender } = renderHook(
      ({ paused }: { paused: boolean }) => useExamClock(deadlineAt, 0, true, onTimeUp, paused, undefined),
      { initialProps: { paused: true } },
    )

    act(() => {
      vi.advanceTimersByTime(20_000)
    })
    rerender({ paused: false })
    expect(result.current.remainingMs).toBe(40_000)
  })
})
