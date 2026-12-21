import { describe, expect, it } from 'vitest'

import { createRepeatGate, quietLevel } from './log-noise'

describe('quietLevel', () => {
  it.each([
    ['uncaught error', 'ResizeObserver loop completed with undelivered notifications.'],
    ['uncaught error', 'ResizeObserver loop limit exceeded'],
    ['unhandled promise rejection', Object.assign(new Error('Transition was aborted because of invalid state'), { name: 'InvalidStateError' })],
  ])('lowers the known harmless %s to info', (message, error) => {
    expect(quietLevel({ level: 'error', logger: 'device-logging', message, error }, true)).toBe('info')
  })

  it('keeps a real error', () => {
    expect(quietLevel({ level: 'error', logger: 'device-logging', message: 'uncaught error', error: new TypeError("Cannot read properties of undefined (reading 'id')") }, true)).toBe('error')
  })

  it.each([
    [{ level: 'error', logger: 'app-sync', message: 'sync failed', error: new TypeError('Failed to fetch') }],
    [{ level: 'error', logger: 'exam-media', message: 'loading media failed', error: Object.assign(new Error('Failed to send a request to the Edge Function'), { name: 'FunctionsFetchError' }) }],
    [{ level: 'warn', logger: 'sync-indicator', message: 'sync failed while connected' }],
  ] as const)('lowers a network failure to info while offline', (record) => {
    expect(quietLevel(record, false)).toBe('info')
    expect(quietLevel(record, true)).toBe(record.level)
  })

  it('leaves info and debug alone', () => {
    expect(quietLevel({ level: 'info', logger: 'x', message: 'ResizeObserver loop limit exceeded' }, true)).toBe('info')
  })
})

describe('createRepeatGate', () => {
  it('writes the first five, then the tenth with its count', () => {
    const gate = createRepeatGate()
    const answers = Array.from({ length: 12 }, () => gate('a'))
    expect(answers.map((answer) => answer.write)).toEqual([true, true, true, true, true, false, false, false, false, true, false, false])
    expect(answers[9]).toEqual({ write: true, repeat: 10 })
    expect(answers[0]).toEqual({ write: true })
  })

  it('writes again at a hundred and a thousand', () => {
    const gate = createRepeatGate()
    const written = Array.from({ length: 1000 }, () => gate('a')).flatMap((answer) => (answer.repeat === undefined ? [] : [answer.repeat]))
    expect(written).toEqual([10, 100, 1000])
  })

  it('counts each key on its own and starts over in a new gate', () => {
    const gate = createRepeatGate()
    for (let index = 0; index < 6; index += 1) gate('a')
    expect(gate('b')).toEqual({ write: true })
    expect(createRepeatGate()('a')).toEqual({ write: true })
  })
})
