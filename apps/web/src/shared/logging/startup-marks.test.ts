import { describe, expect, it, vi } from 'vitest'

import type { Logger } from './logger'
import { createStartupMarks } from './startup-marks'

function fakeLog() {
  const info = vi.fn()
  return { log: { debug: vi.fn(), info, warn: vi.fn(), error: vi.fn() } satisfies Logger, info }
}

function harness() {
  let clock = 0
  const timers: (() => void)[] = []
  const marks = createStartupMarks(
    () => clock,
    (run) => {
      timers.push(run)
      return () => undefined
    },
  )
  return { marks, at: (ms: number) => (clock = ms), fireTimer: () => timers.forEach((run) => run()) }
}

describe('createStartupMarks', () => {
  it('writes one info line with every mark once all are in, in ms from the page start', () => {
    const { marks, at } = harness()
    const { log, info } = fakeLog()
    marks.report(log)
    at(120.4)
    marks.mark('auth-ready')
    at(350)
    marks.mark('database-open')
    marks.mark('database-open')
    at(900)
    marks.mark('account-initialized')
    at(1400)
    marks.mark('permissions-answered')
    expect(info).not.toHaveBeenCalled()
    at(2100.6)
    marks.mark('sync-connected')
    expect(info).toHaveBeenCalledTimes(1)
    expect(info).toHaveBeenCalledWith('startup marks', 'auth-ready 120\ndatabase-open 350\naccount-initialized 900\npermissions-answered 1400\nsync-connected 2101')
    marks.mark('sync-connected')
    expect(info).toHaveBeenCalledTimes(1)
  })

  it('writes what it has when the wait runs out, a missing mark as -, and only once', () => {
    const { marks, at, fireTimer } = harness()
    const { log, info } = fakeLog()
    at(80)
    marks.mark('auth-ready')
    marks.report(log)
    fireTimer()
    marks.mark('database-open')
    fireTimer()
    expect(info).toHaveBeenCalledTimes(1)
    expect(info).toHaveBeenCalledWith('startup marks', 'auth-ready 80\ndatabase-open -\naccount-initialized -\npermissions-answered -\nsync-connected -')
  })
})
