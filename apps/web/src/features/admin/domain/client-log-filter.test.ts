import { describe, expect, it } from 'vitest'

import { deviceKindOf, levelsOf, periodStart } from './client-log-filter'

describe('client log filter', () => {
  const now = new Date('2026-11-09T12:00:00.000Z')

  it('starts each period that long before now', () => {
    expect(periodStart('1h', now)).toBe('2026-11-09T11:00:00.000Z')
    expect(periodStart('24h', now)).toBe('2026-11-08T12:00:00.000Z')
    expect(periodStart('7d', now)).toBe('2026-11-02T12:00:00.000Z')
    expect(periodStart('30d', now)).toBe('2026-10-10T12:00:00.000Z')
  })

  it('keeps the levels of each level filter, every level for "all"', () => {
    expect(levelsOf('problems')).toEqual(['warn', 'error'])
    expect(levelsOf('error')).toEqual(['error'])
    expect(levelsOf('all')).toBeNull()
  })

  it('reads the kind of device from the server key', () => {
    expect(deviceKindOf('Android|app')).toEqual({ os: 'Android', installedApp: true, browser: null })
    expect(deviceKindOf('Android|Chrome')).toEqual({ os: 'Android', installedApp: false, browser: 'Chrome' })
    expect(deviceKindOf('Windows|Samsung Internet')).toEqual({ os: 'Windows', installedApp: false, browser: 'Samsung Internet' })
    expect(deviceKindOf('|app')).toEqual({ os: null, installedApp: true, browser: null })
    expect(deviceKindOf('|')).toEqual({ os: null, installedApp: false, browser: null })
  })
})
