import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { AttemptInfo } from '../domain/exam-model'

import { useAttemptTimer, type AttemptTimerInput } from './use-attempt-timer'

const BASE: AttemptInfo = {
  id: 'a1',
  examId: 'e1',
  versionId: 'v1',
  mode: 'practice',
  skill: 'reading',
  status: 'in_progress',
  startedAt: '2026-12-17T00:00:00.000Z',
  deadlineAt: null,
  submittedAt: null,
  trial: false,
}

const timed = (autoSubmit: boolean): AttemptInfo => ({
  ...BASE,
  settings: { strictAudio: false, practice: { timed: true, autoSubmit, checkEach: false } },
  activeMs: 50_000,
  timeLimitMs: 60_000,
})

function render(info: AttemptInfo | null) {
  const input = { info, offsetMs: 0, running: true, paused: false, deadlineAt: info?.deadlineAt ?? null, onTimeUp: vi.fn(), saveActiveTime: vi.fn() }
  const hook = renderHook((props: AttemptTimerInput) => useAttemptTimer(props), { initialProps: input })
  return { ...hook, input }
}

describe('useAttemptTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-17T00:00:00.000Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('shows no clock for an untimed practice', () => {
    const { result } = render({ ...BASE, settings: { strictAudio: false, practice: { timed: false, autoSubmit: false, checkEach: true } } })
    expect(result.current).toMatchObject({ display: { kind: 'untimed' }, timedOut: false, timeUp: false })
    expect(result.current.rules.interaction).toBe('check')
  })

  it('counts down a timed practice, then says time is up and counts the time over without locking', () => {
    const { result, input } = render(timed(false))
    expect(result.current.display).toMatchObject({ kind: 'remaining', ms: 10_000 })
    act(() => {
      vi.advanceTimersByTime(13_000)
    })
    expect(result.current.display).toMatchObject({ kind: 'overtime', ms: 3_000 })
    expect(result.current).toMatchObject({ timeUp: true, timedOut: false })
    expect(input.onTimeUp).not.toHaveBeenCalled()
  })

  it('submits a timed practice at time up when chosen and locks the answers', () => {
    const { result, input } = render(timed(true))
    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(input.onTimeUp).toHaveBeenCalledTimes(1)
    expect(result.current.timedOut).toBe(true)
  })

  it('keeps the exam room on its deadline', () => {
    const { result } = render({ ...BASE, mode: 'mock', skill: null, deadlineAt: '2026-12-17T00:01:00.000Z' })
    expect(result.current.display).toMatchObject({ kind: 'remaining', ms: 60_000 })
    expect(result.current.rules).toMatchObject({ interaction: 'save', clock: 'deadline' })
  })
})
