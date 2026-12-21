import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { clearPracticeTime, usePracticeClock } from './use-practice-clock'

let visibility: DocumentVisibilityState = 'visible'

function setVisibility(next: DocumentVisibilityState) {
  visibility = next
  document.dispatchEvent(new Event('visibilitychange'))
}

const tick = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms)
  })

describe('usePracticeClock (TPK-CLI-51, 52)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-17T00:00:00.000Z'))
    visibility = 'visible'
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  const render = (props: Partial<Parameters<typeof usePracticeClock>[0]> = {}) => {
    const save = vi.fn()
    const onTimeUp = vi.fn()
    const hook = renderHook((current: Partial<Parameters<typeof usePracticeClock>[0]>) =>
      usePracticeClock({ limitMs: 60_000, initialActiveMs: 0, running: true, paused: false, save, onTimeUp, ...current }),
      { initialProps: props },
    )
    return { ...hook, save, onTimeUp }
  }

  it('starts from the time already used and counts down while the screen shows', () => {
    const { result } = render({ initialActiveMs: 20_000 })
    expect(result.current).toMatchObject({ remainingMs: 40_000, overtimeMs: 0 })
    tick(5_000)
    expect(result.current.remainingMs).toBe(35_000)
  })

  it('stops while the page is hidden and saves the time used when it hides', () => {
    const { result, save } = render()
    tick(3_000)
    setVisibility('hidden')
    expect(save).toHaveBeenLastCalledWith(3_000)
    tick(30_000)
    expect(result.current.remainingMs).toBe(57_000)
    setVisibility('visible')
    tick(2_000)
    expect(result.current.remainingMs).toBe(55_000)
  })

  it('stops while paused for audio loading', () => {
    const { result, rerender } = render()
    tick(2_000)
    rerender({ paused: true })
    tick(10_000)
    expect(result.current.remainingMs).toBe(58_000)
  })

  it('saves the time used every 15 seconds and when the screen closes', () => {
    const { save, unmount } = render({ limitMs: 120_000 })
    tick(15_000)
    expect(save).toHaveBeenLastCalledWith(15_000)
    tick(4_000)
    unmount()
    expect(save).toHaveBeenLastCalledWith(19_000)
  })

  it('says time is up once and then counts the time over', () => {
    const { result, onTimeUp } = render({ initialActiveMs: 58_000 })
    tick(2_000)
    expect(onTimeUp).toHaveBeenCalledTimes(1)
    tick(12_000)
    expect(onTimeUp).toHaveBeenCalledTimes(1)
    expect(result.current).toMatchObject({ remainingMs: 0, overtimeMs: 12_000 })
  })

  it('warns as the remaining time crosses five minutes', () => {
    const { result } = render({ limitMs: 301_000 })
    expect(result.current.warningMs).toBeNull()
    tick(2_000)
    expect(result.current.warningMs).toBe(300_000)
  })

  it('takes the time used once the attempt has loaded, never going back', () => {
    const { result, rerender, save } = render({ running: false })
    rerender({ running: true, initialActiveMs: 30_000 })
    expect(result.current.remainingMs).toBe(30_000)
    rerender({ running: true, initialActiveMs: 10_000 })
    expect(result.current.remainingMs).toBe(30_000)
    setVisibility('hidden')
    expect(save).not.toHaveBeenCalled()
  })

  it('keeps the time used across a reload that comes before the next save reaches the database', () => {
    const first = render({ limitMs: 120_000, storageKey: 'attempt-1' })
    tick(9_000)
    first.unmount()
    const reloaded = render({ limitMs: 120_000, initialActiveMs: 0, storageKey: 'attempt-1' })
    expect(reloaded.result.current.remainingMs).toBe(111_000)
    clearPracticeTime('attempt-1')
    const fresh = render({ limitMs: 120_000, initialActiveMs: 0, storageKey: 'attempt-1' })
    expect(fresh.result.current.remainingMs).toBe(120_000)
  })

  it('saves the time used, overtime included, right before the attempt is submitted', () => {
    const { result, save } = render({ limitMs: 10_000 })
    tick(13_000)
    save.mockClear()
    act(() => void result.current.saveNow())
    expect(save).toHaveBeenCalledWith(13_000)
  })

  it('does not count when the attempt is not running', () => {
    const { result } = render({ running: false })
    tick(5_000)
    expect(result.current.remainingMs).toBe(60_000)
  })
})
