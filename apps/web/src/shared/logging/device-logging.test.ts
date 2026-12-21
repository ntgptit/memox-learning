// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'

import { installDeviceLogging } from './device-logging'
import { createLogger, type LogRecord } from './logger'

describe('installDeviceLogging', () => {
  it('feeds info and above to the remote sink, records uncaught errors and network changes, and installs once', () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const records: LogRecord[] = []
    installDeviceLogging({ deviceSink: (record) => records.push(record) })
    installDeviceLogging({ deviceSink: () => records.push({ level: 'error', logger: 'second', message: 'must not be used' }) })

    createLogger('app').info('hello')
    createLogger('app').debug('too detailed')
    window.dispatchEvent(new ErrorEvent('error', { message: 'boom', error: new Error('boom') }))
    window.dispatchEvent(new Event('offline'))

    expect(records.map((record) => `${record.level} ${record.logger} ${record.message}`)).toEqual([
      'info device-logging device logging started',
      'info app hello',
      'error device-logging uncaught error',
      'info device-logging browser reports offline',
    ])
  })
})
