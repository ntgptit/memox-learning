import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useExamClock } from './use-exam-clock'

describe('useExamClock', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('freezes the countdown while paused for audio loading and extends the deadline as the pause goes on', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-14T00:00:00.000Z'))
    const deadlineAt = '2026-12-14T00:01:00.000Z'
    const onTimeUp = vi.fn()
    const onPaused = vi.fn<(deltaMs: number) => void>()
    const paused = () => onPaused.mock.calls.reduce((sum, [deltaMs]) => sum + deltaMs, 0)

    const { result, rerender } = renderHook(
      ({ paused }: { paused: boolean }) => useExamClock(deadlineAt, 0, true, onTimeUp, paused, onPaused),
      { initialProps: { paused: true } },
    )

    expect(result.current.remainingMs).toBe(60_000)

    act(() => {
      vi.advanceTimersByTime(15_000)
    })
    expect(result.current.remainingMs).toBe(60_000)
    expect(onTimeUp).not.toHaveBeenCalled()
    expect(paused()).toBe(12_000)

    rerender({ paused: false })
    expect(paused()).toBe(15_000)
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
    expect(paused()).toBe(25_000)
    expect(result.current.remainingMs).toBe(55_000)

    act(() => {
      vi.advanceTimersByTime(55_000)
    })
    expect(result.current.remainingMs).toBe(0)
    expect(onTimeUp).toHaveBeenCalledOnce()
  })

  it('has the stored deadline moved before the grace time runs out when the pause outlasts it', () => {
    vi.useFakeTimers()
    const start = Date.parse('2026-12-14T00:00:00.000Z')
    vi.setSystemTime(start)
    const stored = { deadline: start + 2_000 }
    const onTimeUp = vi.fn()
    const { result, rerender } = renderHook(
      ({ deadlineAt, paused }: { deadlineAt: string; paused: boolean }) =>
        useExamClock(deadlineAt, 0, true, onTimeUp, paused, (deltaMs) => {
          stored.deadline += deltaMs
        }),
      { initialProps: { deadlineAt: new Date(stored.deadline).toISOString(), paused: true } },
    )
    for (let second = 1; second <= 28; second += 1) {
      act(() => {
        vi.advanceTimersByTime(1_000)
      })
      rerender({ deadlineAt: new Date(stored.deadline).toISOString(), paused: true })
      expect(Date.now() - stored.deadline).toBeLessThan(5_000)
      expect(result.current.remainingMs).toBe(2_000)
    }
    rerender({ deadlineAt: new Date(stored.deadline).toISOString(), paused: false })
    rerender({ deadlineAt: new Date(stored.deadline).toISOString(), paused: false })
    expect(result.current.remainingMs).toBe(2_000)
    expect(onTimeUp).not.toHaveBeenCalled()
  })

  it('does not drift deadline locally when onPaused is omitted', () => {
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
